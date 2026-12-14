import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettings } from '../../src/app/settings';
import type { SyncItemId } from '../../src/offline/plan';
import { useSyncState, type ItemState, type SyncItem } from '../../src/offline/syncState';
import { renderApp } from '../app/renderApp';
import { learningFixtures } from '../features/words/learningSetup';

const engine = vi.hoisted(() => ({
  start: vi.fn(),
  stop: vi.fn(),
  run: vi.fn(() => Promise.resolve()),
  check: vi.fn(() => Promise.resolve()),
  pause: vi.fn(),
  resume: vi.fn(() => Promise.resolve()),
  allowMobileData: vi.fn(() => Promise.resolve()),
  allowLowStorage: vi.fn(() => Promise.resolve()),
}));

vi.mock('../../src/offline/control', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  syncEngine: () => Promise.resolve(engine),
}));

learningFixtures();

const MB = 1_000_000;

function item(id: SyncItemId, state: ItemState, total: number, stored = 0): SyncItem {
  return { id, state, total, stored, error: null };
}

function nav(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Main' });
}

/** The shell's live region; not role="status", which pages use for their own feedback. */
function said(): Element {
  const region = nav().querySelector('[aria-live="polite"]');
  if (!region) {
    throw new Error('no live region in the shell');
  }
  return region;
}

function panel(): HTMLElement {
  return screen.getByRole('region', { name: 'Airplane mode' });
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe('saving for offline, in the shell', () => {
  it('shows progress while saving, with Pause, and says when it is ready', async () => {
    const user = userEvent.setup();
    renderApp('/about');
    act(() => {
      useSyncState.setState({
        phase: 'saving',
        items: [item('packs', 'ready', 40 * MB, 40 * MB), item('speech', 'saving', 60 * MB, 0)],
      });
    });
    expect(within(nav()).getByRole('link', { name: 'Saving for offline 40%' })).toHaveAttribute(
      'href',
      '/me/offline',
    );
    await user.click(within(nav()).getByRole('button', { name: 'Pause' }));
    await waitFor(() => {
      expect(engine.pause).toHaveBeenCalledOnce();
    });

    // The percentage is never announced; finishing is.
    expect(said()).toHaveTextContent('');
    act(() => {
      useSyncState.setState({
        phase: 'done',
        items: [
          item('packs', 'ready', 40 * MB, 40 * MB),
          item('speech', 'ready', 60 * MB, 60 * MB),
        ],
      });
    });
    expect(said()).toHaveTextContent('Ready for airplane mode');
    expect(within(nav()).queryByRole('button', { name: 'Pause' })).not.toBeInTheDocument();
  });

  it('does not announce a visit where everything was already saved', () => {
    renderApp('/about');
    act(() => {
      useSyncState.setState({ phase: 'checking' });
    });
    act(() => {
      useSyncState.setState({ phase: 'done', items: [item('packs', 'ready', MB, MB)] });
    });
    expect(said()).toHaveTextContent('');
  });

  it('asks before mobile data, and keeps quiet for the visit once dismissed', async () => {
    const user = userEvent.setup();
    renderApp('/about');
    act(() => {
      useSyncState.setState({ phase: 'blocked', blocker: 'mobile-data', need: 300 * MB });
    });
    expect(within(nav()).getByRole('link', { name: 'Save for offline?' })).toHaveAttribute(
      'href',
      '/me/offline',
    );
    expect(said()).toHaveTextContent('Save for offline?');
    await user.click(within(nav()).getByRole('button', { name: 'Not now' }));
    expect(
      within(nav()).queryByRole('link', { name: 'Save for offline?' }),
    ).not.toBeInTheDocument();
    expect(sessionStorage.getItem('offline-sync-ask-dismissed')).toBe('1');
  });

  it('waits for a connection without asking anything', () => {
    renderApp('/about');
    act(() => {
      useSyncState.setState({ phase: 'blocked', blocker: 'offline', need: MB });
    });
    expect(
      within(nav()).queryByRole('link', { name: 'Save for offline?' }),
    ).not.toBeInTheDocument();
  });
});

describe('Me → Offline: airplane mode', () => {
  it('checks what is saved when it opens, and saves the rest on request', async () => {
    const user = userEvent.setup();
    renderApp('/me/offline');
    await screen.findByRole('region', { name: 'Airplane mode' });
    await waitFor(() => {
      expect(engine.check).toHaveBeenCalledOnce();
    });
    act(() => {
      useSyncState.setState({
        phase: 'idle',
        need: 300 * MB,
        items: [item('packs', 'waiting', 40 * MB), item('speech', 'unavailable', 0)],
      });
    });
    expect(within(panel()).getByText('300 MB still to save for airplane mode.')).toBeVisible();
    const packs = within(panel())
      .getByText('Word sounds, full dictionary, stroke order and look-alikes')
      .closest('li');
    expect(packs).not.toBeNull();
    expect(within(packs as HTMLElement).getByText('Waiting')).toBeVisible();
    expect(within(packs as HTMLElement).getByText('40 MB')).toBeVisible();
    expect(within(panel()).getByText('Not in this version')).toBeVisible();

    await user.click(within(panel()).getByRole('button', { name: 'Save everything now' }));
    await waitFor(() => {
      expect(engine.start).toHaveBeenCalledOnce();
    });
  });

  it('shows progress with Pause, then Resume', async () => {
    const user = userEvent.setup();
    renderApp('/me/offline');
    await screen.findByRole('region', { name: 'Airplane mode' });
    act(() => {
      useSyncState.setState({
        phase: 'saving',
        items: [
          item('packs', 'ready', 40 * MB, 40 * MB),
          item('speech', 'saving', 160 * MB, 10 * MB),
        ],
      });
    });
    expect(within(panel()).getByText('Saving for offline · 25%')).toBeVisible();
    expect(within(panel()).getByRole('progressbar', { name: 'Airplane mode' })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    expect(within(panel()).getByText('10 MB of 160 MB')).toBeVisible();
    await user.click(within(panel()).getByRole('button', { name: 'Pause' }));
    await waitFor(() => {
      expect(engine.pause).toHaveBeenCalledOnce();
    });
    act(() => {
      useSyncState.setState({ phase: 'paused' });
    });
    await user.click(within(panel()).getByRole('button', { name: 'Resume' }));
    await waitFor(() => {
      expect(engine.resume).toHaveBeenCalledOnce();
    });
  });

  it('asks about mobile data and space, and answers with the engine', async () => {
    const user = userEvent.setup();
    renderApp('/me/offline');
    await screen.findByRole('region', { name: 'Airplane mode' });
    act(() => {
      useSyncState.setState({
        phase: 'blocked',
        blocker: 'mobile-data',
        need: 300 * MB,
        items: [item('speech', 'waiting', 300 * MB)],
      });
    });
    expect(
      within(panel()).getByText('This looks like mobile data. Saving the rest needs 300 MB.'),
    ).toBeVisible();
    await user.click(within(panel()).getByRole('button', { name: 'Use mobile data' }));
    await waitFor(() => {
      expect(engine.allowMobileData).toHaveBeenCalledOnce();
    });

    act(() => {
      useSyncState.setState({ blocker: 'storage', free: 200 * MB });
    });
    expect(
      within(panel()).getByText('Saving the rest needs 300 MB, and about 200 MB is free.'),
    ).toBeVisible();
    await user.click(within(panel()).getByRole('button', { name: 'Try anyway' }));
    await waitFor(() => {
      expect(engine.allowLowStorage).toHaveBeenCalledOnce();
    });
  });

  it('says when it is ready, offers a retry after a failure, and has the switch', async () => {
    const user = userEvent.setup();
    renderApp('/me/offline');
    await screen.findByRole('region', { name: 'Airplane mode' });
    act(() => {
      useSyncState.setState({ phase: 'done', items: [item('packs', 'ready', MB, MB)] });
    });
    expect(within(panel()).getByText('Ready for airplane mode')).toBeVisible();
    expect(within(panel()).getByText('Saved')).toBeVisible();

    act(() => {
      useSyncState.setState({
        phase: 'failed',
        items: [{ ...item('speech', 'failed', MB), error: 'Checksum mismatch' }],
      });
    });
    expect(within(panel()).getByText('Checksum mismatch')).toBeVisible();
    await user.click(within(panel()).getByRole('button', { name: 'Try again' }));
    await waitFor(() => {
      expect(engine.run).toHaveBeenCalledOnce();
    });

    const toggle = within(panel()).getByRole('switch', {
      name: /^Save everything for offline automatically/,
    });
    expect(toggle).toBeChecked();
    expect(
      screen.getByText(
        'While automatic saving is on, anything you remove is saved again on your next visit.',
      ),
    ).toBeVisible();
    await user.click(toggle);
    expect(useSettings.getState().offlineAuto).toBe(false);
    expect(
      screen.queryByText(
        'While automatic saving is on, anything you remove is saved again on your next visit.',
      ),
    ).not.toBeInTheDocument();
  });
});
