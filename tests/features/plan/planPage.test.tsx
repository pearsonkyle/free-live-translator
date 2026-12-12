import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import { PLAN_START_KEY } from '../../../src/features/plan/planData';
import { planLessons } from '../../../src/engines/plan/yearPlan';
import { unitsFor } from '../../../src/engines/lesson/course';
import { addDays, dayKey } from '../../../src/engines/progress/days';
import { COURSE } from '../../../src/features/learn/courseData';
import { renderApp } from '../../app/renderApp';
import { day } from '../../data/rows';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

const plan = planLessons(unitsFor(COURSE, 'mandarin'));

async function doneLessons(count: number): Promise<void> {
  const now = Date.now();
  await fixtures.database.progress.bulkPut(
    plan.slice(0, count).map((item) => ({
      id: `lesson:${item.place.lesson.id}`,
      kind: 'lesson' as const,
      status: 'done' as const,
      score: 90,
      best: 90,
      attempts: 1,
      completedAt: now,
      updatedAt: now,
    })),
  );
}

describe('The year plan', () => {
  it('starts on the first day of study and lists this week’s lessons', async () => {
    const today = dayKey(Date.now());
    await fixtures.database.stats.bulkPut([day(addDays(today, -8), { xp: 10, seconds: 600 })]);
    // Week 1 done, eight days in: the next lesson is this week's first.
    await doneLessons(plan.filter((item) => item.week === 1).length);
    renderApp('/plan');
    expect(await screen.findByRole('heading', { level: 1, name: 'Year plan' })).toBeVisible();
    expect(await screen.findByRole('heading', { name: 'Week 2 of 52' })).toBeVisible();
    expect(screen.getByText(/^(On track|\d+ days? (ahead|behind))$/)).toBeVisible();

    const week = within(screen.getByRole('region', { name: 'This week' }));
    const thisWeek = plan.filter((item) => item.week === 2);
    expect(week.getAllByRole('link')).toHaveLength(thisWeek.length);
    expect(week.getByRole('link', { current: 'step' })).toBeInTheDocument();

    const year = within(screen.getByRole('region', { name: 'The year' }));
    expect(year.getByRole('meter', { name: 'HSK 1' })).toHaveAttribute(
      'aria-valuenow',
      String(plan.filter((item) => item.week === 1).length),
    );
    expect(year.getByText('now')).toBeVisible();
  });

  it('says how far behind, and how to catch up, without blame', async () => {
    const today = dayKey(Date.now());
    await fixtures.database.stats.bulkPut([day(addDays(today, -30), { xp: 10, seconds: 600 })]);
    renderApp('/plan');
    expect(await screen.findByRole('heading', { name: 'Week 5 of 52' })).toBeVisible();
    expect(screen.getByText(/^\d+ days behind$/)).toBeVisible();
    expect(screen.getByText(/brings you back on track\. Or move the start date/)).toBeVisible();
  });

  it('lets the learner move the start date, and go back to the first day of study', async () => {
    const user = userEvent.setup();
    const today = dayKey(Date.now());
    await fixtures.database.stats.bulkPut([day(addDays(today, -20), { xp: 10, seconds: 600 })]);
    renderApp('/plan');
    expect(await screen.findByRole('heading', { name: 'Week 3 of 52' })).toBeVisible();
    const field = screen.getByLabelText('Start the plan on');
    await user.clear(field);
    await user.type(field, today);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('heading', { name: 'Week 1 of 52' })).toBeVisible();
    await waitFor(async () => {
      expect((await fixtures.database.meta.get(PLAN_START_KEY))?.value).toBe(today);
    });
    await user.click(screen.getByRole('button', { name: 'Use my first day of study' }));
    expect(await screen.findByRole('heading', { name: 'Week 3 of 52' })).toBeVisible();
  });

  it('shows its line under Up next on Learn', async () => {
    useSettings.getState().update({ onboarded: true, track: 'mandarin' });
    await doneLessons(1);
    renderApp('/learn');
    expect(
      await screen.findByRole('link', { name: /^Week 1 of the year plan · / }, { timeout: 4000 }),
    ).toHaveAttribute('href', '/plan');
  });
});
