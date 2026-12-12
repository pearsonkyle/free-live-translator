import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PACK_CACHE_NAME } from '../../../src/content/packs';
import { renderApp } from '../../app/renderApp';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

function packRow(name: string): HTMLElement {
  const row = screen.getByText(name).closest('li');
  if (!row) {
    throw new Error(`no row for ${name}`);
  }
  return row;
}

describe('offline library packs', () => {
  it('downloads the full dictionary, which lookups then use, and removes it in two taps', async () => {
    const user = userEvent.setup();
    renderApp('/me/offline');
    await user.click(await screen.findByRole('button', { name: 'Download: Full dictionary' }));
    await waitFor(() => {
      expect(within(packRow('Full dictionary')).getByText('Ready offline')).toBeInTheDocument();
    });
    const stored = fixtures.content.caches.stores.get(PACK_CACHE_NAME);
    expect(stored?.size).toBe(1);
    const dictionary = await fixtures.content.store.dictionary();
    expect(dictionary.has('饮茶')).toBe(true);

    const remove = within(packRow('Full dictionary')).getByRole('button', {
      name: 'Remove: Full dictionary',
    });
    await user.click(remove);
    await user.click(
      within(packRow('Full dictionary')).getByRole('button', {
        name: 'Tap again to remove: Full dictionary',
      }),
    );
    await waitFor(() => {
      expect(within(packRow('Full dictionary')).getByText('Not downloaded')).toBeInTheDocument();
    });
    expect((await fixtures.content.store.dictionary()).has('饮茶')).toBe(false);
  });
});
