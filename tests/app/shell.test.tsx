import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, readSettings, useSettings } from '../../src/app/settings';
import { createBackup, encodeBackup } from '../../src/data/backup';
import { LearnDatabase, setDatabase } from '../../src/data/db';
import { card, word } from '../data/rows';
import { renderApp } from './renderApp';

function nav(): HTMLElement {
  return screen.getByRole('navigation', { name: 'Main' });
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'en';
  useSettings.getState().replace(DEFAULT_SETTINGS);
});

describe('app shell', () => {
  it('has one navigation with five places, the translator first', () => {
    renderApp();
    const links = within(nav()).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Translate',
      'Learn',
      'Explore',
      'Review',
      'Me',
    ]);
    expect(within(nav()).getByRole('link', { name: 'Translate' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('moves between pages from the navigation', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.click(within(nav()).getByRole('link', { name: 'Learn' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Learn' })).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: 'Learn' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    // The first visit to Learn asks a few questions before the course.
    expect(
      screen.getByRole('heading', { level: 2, name: 'What matters most to you?' }),
    ).toBeInTheDocument();
    await user.click(within(nav()).getByRole('link', { name: 'Explore' }));
    await user.click(await screen.findByRole('link', { name: 'For you' }));
    expect(await screen.findByRole('tab', { name: 'For you' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(within(nav()).getByRole('link', { name: 'Translate' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Live Translator' })).toBeInTheDocument();
  });

  it('finds pronunciation by purpose before onboarding', async () => {
    const user = userEvent.setup();
    renderApp('/explore');
    await user.type(await screen.findByRole('searchbox'), 'spectrogram');
    expect(screen.queryByRole('link', { name: 'Dictionary' })).toBeNull();
    await user.click(screen.getByRole('link', { name: 'Pinyin sounds' }));
    expect(await screen.findByRole('button', { name: 'lǜ' })).toBeInTheDocument();
    expect(within(nav()).getByRole('link', { name: 'Explore' })).toHaveAttribute(
      'aria-current',
      'location',
    );
  });
  it('opens deep links directly', async () => {
    renderApp('/review');
    expect(await screen.findByRole('heading', { level: 1, name: 'Review' })).toBeInTheDocument();
  });

  it('says so when a page does not exist', async () => {
    renderApp('/no-such-page');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
  });

  it('lists the principles on the About page', async () => {
    renderApp('/about');
    const heading = await screen.findByRole('heading', { level: 2, name: 'Principles' });
    const section = heading.closest('section');
    expect(section).not.toBeNull();
    expect(within(section as HTMLElement).getAllByRole('listitem')).toHaveLength(9);
  });
});

describe('Settings', () => {
  it('changes and remembers the theme and comfort settings', async () => {
    const user = userEvent.setup();
    renderApp('/me/settings');
    const themes = await screen.findByRole('group', { name: 'Colour theme' });
    expect(within(themes).getByRole('button', { name: 'Paper' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(themes).getByRole('button', { name: 'Jade' }));
    expect(within(themes).getByRole('button', { name: 'Jade' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('switch', { name: /calm visuals/i }));
    await user.click(
      within(screen.getByRole('group', { name: 'Chinese character size' })).getByRole('button', {
        name: 'Extra large',
      }),
    );
    expect(readSettings(localStorage)).toMatchObject({
      theme: 'jade',
      calm: true,
      hanziSize: 'xl',
    });
  });

  it('shows the reading preview the way the settings ask', async () => {
    const user = userEvent.setup();
    renderApp('/me/settings');
    await screen.findByRole('heading', { level: 1, name: 'Settings' });
    expect(screen.getByText('gōng')).toBeVisible();
    expect(screen.getByText('工').closest('ruby')).toHaveClass('t1');

    await user.click(screen.getByRole('switch', { name: /^tone colours/i }));
    expect(screen.getByText('工').closest('ruby')).not.toHaveClass('t1');

    await user.click(
      within(screen.getByRole('group', { name: 'I am learning' })).getByRole('button', {
        name: 'Cantonese',
      }),
    );
    expect(screen.getByText('gung1')).toBeInTheDocument();
  });

  it('switches the scenes between the flat and storybook looks', async () => {
    const user = userEvent.setup();
    renderApp('/me/settings');
    const style = await screen.findByRole('group', { name: 'Scene style' });
    expect(within(style).getByRole('button', { name: 'Retro anime' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const preview = document.querySelector('.scene-style-preview svg');
    expect(preview).toHaveClass('retro');
    await user.click(within(style).getByRole('button', { name: 'Storybook' }));
    expect(document.querySelector('.scene-style-preview svg')).toHaveClass('storybook');
    expect(readSettings(localStorage).sceneStyle).toBe('storybook');
  });

  it('hides the daily goal in the classic style', async () => {
    const user = userEvent.setup();
    renderApp('/me/settings');
    await screen.findByRole('group', { name: 'Daily goal' });
    await user.click(
      within(screen.getByRole('group', { name: 'Style' })).getByRole('button', { name: 'Classic' }),
    );
    expect(screen.queryByRole('group', { name: 'Daily goal' })).toBeNull();
  });

  it('switches the interface language for the whole app', async () => {
    const user = userEvent.setup();
    renderApp('/me/settings');
    const language = await screen.findByRole('group', { name: 'Interface language' });
    await user.click(within(language).getByRole('button', { name: '繁體中文' }));
    expect(screen.getByRole('heading', { level: 1, name: '設定' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: '主選單' })).getByRole('link', {
        name: '溫習',
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('zh-Hant');
  });
});

describe('offline library', () => {
  it('lists what is saved, honestly, when the browser keeps nothing', async () => {
    renderApp('/me/offline');
    expect(await screen.findByText('Speech recognition')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText('Not downloaded')).toHaveLength(4);
    });
    expect(
      screen.getByText('This browser does not say how much space is used.'),
    ).toBeInTheDocument();
  });
});

describe('backup and transfer', () => {
  let database: LearnDatabase;

  beforeEach(() => {
    database = new LearnDatabase(`shell-test-${String(Math.random())}`);
    setDatabase(database);
  });

  afterEach(async () => {
    setDatabase(null);
    await database.delete();
  });

  it('shows what is on the device and combines a backup file', async () => {
    const user = userEvent.setup();
    await database.cards.put(card('工作', 10));

    const other = new LearnDatabase(`shell-test-other-${String(Math.random())}`);
    await other.cards.bulkPut([card('工作', 5), card('老板', 20)]);
    await other.words.put(word('同事', 30));
    const bytes = await encodeBackup(
      await createBackup(other, { ...DEFAULT_SETTINGS, theme: 'lantern' }, Date.UTC(2026, 11, 1)),
    );
    await other.delete();

    renderApp('/me/transfer');
    const tiles = await screen.findByRole('region', { name: 'On this device' });
    await waitFor(() => {
      expect(within(tiles).getByText('Review cards').nextElementSibling).toHaveTextContent('1');
    });

    const file = new File([bytes as BlobPart], 'backup.json.gz', { type: 'application/gzip' });
    await user.upload(screen.getByLabelText('Choose a backup file'), file);
    const preview = (await screen.findByText(/Combining it will change/))
      .parentElement as HTMLElement;
    expect(within(preview).getByText('Review cards').closest('li')).toHaveTextContent('1 new');
    expect(within(preview).getByText('Saved words').closest('li')).toHaveTextContent('1 new');

    await user.click(screen.getByRole('checkbox', { name: /also use the backup/i }));
    await user.click(screen.getByRole('button', { name: 'Combine' }));
    expect(await screen.findByText('Done: 2 items added or updated.')).toBeInTheDocument();
    expect(await database.cards.count()).toBe(2);
    expect(useSettings.getState().theme).toBe('lantern');
  });

  it('says so when a file is not a backup', async () => {
    const user = userEvent.setup();
    renderApp('/me/transfer');
    const input = await screen.findByLabelText('Choose a backup file');
    await user.upload(input, new File(['hello'], 'notes.json', { type: 'application/json' }));
    expect(await screen.findByText('That file could not be read as a backup.')).toBeInTheDocument();
  });
});
