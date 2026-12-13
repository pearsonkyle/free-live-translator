import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import type { ProgressRow } from '../../../src/data/db';
import AchievementsPage from '../../../src/features/achievements/AchievementsPage';
import { REWARD_UNITS, SEEN_KEY } from '../../../src/features/achievements/achievementsData';
import MePage from '../../../src/features/me/MePage';
import { day } from '../../data/rows';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

const lessonDone = (id: string): ProgressRow => ({
  id: `lesson:${id}`,
  kind: 'lesson',
  status: 'done',
  score: 100,
  best: 100,
  attempts: 1,
  completedAt: 1,
  updatedAt: 1,
});

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/me" element={<MePage />} />
        <Route path="/me/achievements" element={<AchievementsPage />} />
        <Route path="/learn/*" element={<p>Learn page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function finishFirstUnit(): Promise<void> {
  const unit = REWARD_UNITS.find((candidate) => candidate.id === 'hsk1-u1');
  await fixtures.database.progress.bulkPut((unit?.lessons ?? []).map(lessonDone));
}

describe('the achievements shelf', () => {
  it('groups achievements, with the way to earn each one', async () => {
    await fixtures.database.meta.put({ key: SEEN_KEY, value: [], updatedAt: 1 });
    await fixtures.database.stats.bulkPut([
      day('2026-12-01', { xp: 10, reviews: 1 }),
      day('2026-12-03', { xp: 10, reviews: 1 }),
    ]);
    renderAt('/me/achievements');
    expect(screen.getByRole('heading', { name: 'Achievements' })).toBeInTheDocument();
    for (const group of ['Course', 'Words and characters', 'Skills', 'Days of study']) {
      expect(screen.getByRole('heading', { name: group })).toBeInTheDocument();
    }
    const days = (await screen.findByText('Three days of study')).closest('li');
    expect(days).not.toBeNull();
    const tile = within(days as HTMLElement);
    expect(tile.getByText('Study on 3 different days, in a row or not')).toBeInTheDocument();
    expect(await tile.findByRole('progressbar', { name: 'Three days of study' })).toHaveTextContent(
      '2 of 3',
    );
    expect(tile.getByRole('link', { name: 'Go there' })).toHaveAttribute('href', '/learn');
    // Cantonese ones stay out of a Mandarin learner's way.
    expect(screen.queryByText('First steps in Cantonese')).toBeNull();
    expect(screen.getByText(/no notifications and no leaderboards/)).toBeInTheDocument();
  });

  it('shows the next step of each ladder and folds the steps after it', async () => {
    renderAt('/me/achievements');
    const next = await screen.findByText('10 words');
    expect(next.closest('details')).toBeNull();
    for (const later of ['50 words', '1,000 words', 'Ten days of study']) {
      expect(screen.getByText(later).closest('details')).not.toBeNull();
    }
    expect(screen.getByText('Three days of study').closest('details')).toBeNull();
    expect(screen.getByText('5 more after these')).toBeInTheDocument();
  });

  it('points out a new one once, then lets it be', async () => {
    await fixtures.database.meta.put({ key: SEEN_KEY, value: [], updatedAt: 1 });
    await finishFirstUnit();
    renderAt('/me/achievements');
    const note = await screen.findByRole('status');
    expect(note).toHaveTextContent('You earned: First unit.');
    const tile = screen.getAllByText('First unit').at(-1)?.closest('li');
    expect(within(tile as HTMLElement).getByText('Earned')).toBeInTheDocument();
    fireEvent.click(within(note).getByRole('button', { name: 'OK' }));
    await waitFor(() => {
      expect(screen.queryByRole('status')).toBeNull();
    });
    expect((await fixtures.database.meta.get(SEEN_KEY))?.value).toEqual(['first-unit']);
  });

  it('shows Cantonese achievements on the Cantonese track', async () => {
    useSettings.getState().update({ track: 'both' });
    renderAt('/me/achievements');
    expect(await screen.findByText('First steps in Cantonese')).toBeInTheDocument();
  });

  it('has a tile on Me with the count', async () => {
    await fixtures.database.meta.put({ key: SEEN_KEY, value: ['first-unit'], updatedAt: 1 });
    await finishFirstUnit();
    renderAt('/me');
    const link = await screen.findByRole('link', { name: /Achievements.*1 of \d+ earned/ });
    expect(link).toHaveAttribute('href', '/me/achievements');
    // Seen already, so nothing is pointed out.
    expect(screen.queryByText(/You earned/)).toBeNull();
  });
});
