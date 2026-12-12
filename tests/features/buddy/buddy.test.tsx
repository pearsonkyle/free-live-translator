import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import type { ProgressRow } from '../../../src/data/db';
import BuddyPage from '../../../src/features/buddy/BuddyPage';
import { NewUnlocks } from '../../../src/features/buddy/NewUnlocks';
import { OUTFIT_KEY, SEEN_KEY, WARDROBE, outfitFrom } from '../../../src/features/buddy/buddyData';
import { renderApp } from '../../app/renderApp';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

function lessonDone(id: string): ProgressRow {
  return {
    id: `lesson:${id}`,
    kind: 'lesson',
    status: 'done',
    score: 100,
    best: 100,
    attempts: 1,
    completedAt: 1,
    updatedAt: 1,
  };
}

function Wardrobe({ path = '/me/buddy' }: { path?: string }): JSX.Element {
  return (
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/me/buddy" element={<BuddyPage />} />
        <Route
          path="/somewhere"
          element={<NewUnlocks fresh={WARDROBE.items.filter((item) => item.id === 'neck-scarf')} />}
        />
      </Routes>
    </MemoryRouter>
  );
}

/** The tiles of the slot chosen in the pills. */
function openSlot(name: string): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name }));
  return screen.getByRole('list', { name });
}

describe('the wardrobe', () => {
  it('shows the buddy flat and how to earn each locked item', async () => {
    render(<Wardrobe />);
    expect(await screen.findByRole('heading', { name: 'Your study buddy' })).toBeInTheDocument();
    expect(await screen.findByText(/things earned/)).toBeInTheDocument();
    expect(document.querySelector('[data-buddy="2d"]')).not.toBeNull();

    const tops = openSlot('Tops');
    const blazer = within(tops).getByText('Blazer and tie, locked').closest('li');
    if (!blazer) {
      throw new Error('no blazer tile');
    }
    expect(within(blazer).getByText('Finish the unit “U4 · At work”')).toBeInTheDocument();
    expect(within(blazer).getByRole('progressbar', { name: '0 of 2' })).toBeInTheDocument();
    expect(within(blazer).getByRole('link', { name: 'Go there' })).toHaveAttribute(
      'href',
      '/learn/hsk1-u4-l1',
    );
    expect(within(tops).getByRole('button', { name: /T-shirt/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const glasses = openSlot('Glasses');
    expect(within(glasses).getByText('Review 100 cards')).toBeInTheDocument();
    expect(within(glasses).getByRole('button', { name: 'None' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('opens an item once it is earned, with the next lesson as the way there', async () => {
    await fixtures.database.progress.put(lessonDone('hsk1-u4-l1'));
    render(<Wardrobe />);
    await screen.findByText(/things earned/);
    const tops = openSlot('Tops');
    await waitFor(() => {
      expect(within(tops).getByRole('progressbar', { name: '1 of 2' })).toBeInTheDocument();
    });
    const links = within(tops).getAllByRole('link', { name: 'Go there' });
    expect(links.map((link) => link.getAttribute('href'))).toContain('/learn/hsk1-u4-l2');

    await fixtures.database.progress.put(lessonDone('hsk1-u4-l2'));
    expect(
      await within(screen.getByRole('list', { name: 'Tops' })).findByRole('button', {
        name: /Blazer and tie/,
      }),
    ).toBeInTheDocument();
    // The playful celebration names what is new; OK puts it away for good.
    const note = await screen.findByText(/You earned: .*Blazer and tie/);
    expect(note).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Have a look' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    await waitFor(async () => {
      expect((await fixtures.database.meta.get(SEEN_KEY))?.value).toEqual(
        expect.arrayContaining(['top-blazer', 'backdrop-office']),
      );
    });
    await waitFor(() => {
      expect(screen.queryByText(/You earned/)).toBeNull();
    });
  });

  it('keeps what the buddy wears, and can take a hat off again', async () => {
    render(<Wardrobe />);
    await screen.findByText(/things earned/);
    const hats = openSlot('Hats');
    fireEvent.click(within(hats).getByRole('button', { name: /Beanie/ }));
    expect(await screen.findByText(/· Saved/)).toBeInTheDocument();
    expect(within(hats).getByRole('button', { name: /Beanie/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await waitFor(async () => {
      expect(outfitFrom((await fixtures.database.meta.get(OUTFIT_KEY))?.value).items.hat).toBe(
        'hat-beanie',
      );
    });

    // Only the plain place is free; the rest are earned.
    expect(
      within(openSlot('Places'))
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['PlainWearing']);
    fireEvent.click(screen.getByRole('button', { name: 'Skin' }));
    const skins = screen.getByRole('group', { name: 'Skin' });
    fireEvent.click(within(skins).getByRole('button', { name: 'Colour 1' }));
    await waitFor(async () => {
      const stored = outfitFrom((await fixtures.database.meta.get(OUTFIT_KEY))?.value);
      expect(stored.skin).toBe(WARDROBE.skins[0]);
      expect(stored.items.hat).toBe('hat-beanie');
      expect(stored.items.backdrop).toBe('backdrop-plain');
    });

    fireEvent.click(within(openSlot('Hats')).getByRole('button', { name: 'None' }));
    await waitFor(async () => {
      const stored = outfitFrom((await fixtures.database.meta.get(OUTFIT_KEY))?.value);
      expect(stored.items.hat).toBeUndefined();
      expect(stored.items.top).toBe('top-tee');
    });
  });

  it('chooses how the buddy is shown', async () => {
    render(<Wardrobe />);
    await screen.findByText(/things earned/);
    const show = screen.getByRole('group', { name: 'Show your buddy' });
    fireEvent.click(within(show).getByRole('button', { name: 'Flat' }));
    expect(useSettings.getState().buddy).toBe('2d');
  });

  it('shows new things quietly in Classic, with a way to the wardrobe', async () => {
    useSettings.getState().update({ experience: 'classic' });
    render(<Wardrobe path="/somewhere" />);
    expect(screen.getByText('You earned: Scarf.')).toBeInTheDocument();
    expect(document.querySelector('.new-unlocks.quiet')).not.toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Have a look' }));
    await waitFor(async () => {
      expect((await fixtures.database.meta.get(SEEN_KEY))?.value).toEqual(['neck-scarf']);
    });
  });

  it('is on the Me page and at /me/buddy', async () => {
    const { unmount } = renderApp('/me');
    const tile = await screen.findByRole('link', { name: /Dress your buddy/ });
    expect(tile).toHaveAttribute('href', '/me/buddy');
    unmount();
    renderApp('/me/buddy');
    expect(await screen.findByRole('heading', { name: 'Your study buddy' })).toBeInTheDocument();
  });
});
