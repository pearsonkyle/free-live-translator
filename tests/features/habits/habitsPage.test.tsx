import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { readSettings } from '../../../src/app/settings';
import { addDays, dayKey } from '../../../src/engines/progress/days';
import { renderApp } from '../../app/renderApp';
import { activity, day, log } from '../../data/rows';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

/** Six study days of ten minutes: the last six days and today, but not three days ago. */
async function seedHistory(): Promise<void> {
  const now = Date.now();
  const today = dayKey(now);
  const days = [-6, -5, -4, -2, -1, 0].map((back) =>
    day(addDays(today, back), { xp: 10, reviews: 5, seconds: 600 }),
  );
  await fixtures.database.stats.bulkPut(days);
  await fixtures.database.logs.bulkPut(
    Array.from({ length: 12 }, (_, i) => ({
      ...log(`l${String(i)}`, `c${String(i)}`, now - i * 1000),
      rating: i < 3 ? 1 : 3,
      state: i < 4 ? 0 : 2,
    })),
  );
  await fixtures.database.activity.bulkPut([
    activity(now - 5000, { kind: 'lesson', ref: 'a', finished: true }),
    activity(now - 4000, { kind: 'lesson', ref: 'b', finished: false }),
    activity(now - 3000, { kind: 'clip', ref: 'c', finished: true }),
  ]);
}

function tile(label: string): HTMLElement {
  const element = screen.getByText(label).nextElementSibling;
  expect(element).not.toBeNull();
  return element as HTMLElement;
}

describe('Your habits', () => {
  it('shows the learner their own record, with the formula behind the one estimate', async () => {
    await seedHistory();
    renderApp('/me/habits');
    expect(await screen.findByRole('heading', { level: 1, name: 'Your habits' })).toBeVisible();
    await waitFor(() => {
      expect(tile('Days studied')).toHaveTextContent('6');
    });
    expect(tile('A usual study day')).toHaveTextContent('10 min');
    expect(tile('A usual visit')).toHaveTextContent('5 min');
    expect(tile('Chance of tomorrow')).toHaveTextContent('67%');

    // Studied today; of the 4 earlier study days, 3 were followed by another.
    expect(screen.getByText('(3 + 1) ÷ (4 + 2) = 67%')).toBeInTheDocument();
    expect(
      screen.getByText(/You studied today\. .* 4 days like that, and 3 of them/),
    ).toBeVisible();

    expect(screen.getByRole('img', { name: 'Answers by weekday and hour' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'The next day: 4 times' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'After 2 days: 1 time' })).toBeInTheDocument();
    expect(screen.getByText(/longest break was 2 days, and you came back/)).toBeVisible();
    expect(screen.getByRole('img', { name: /: 75% of 12 answers$/ })).toBeInTheDocument();

    expect(screen.getByText('1 of 2 finished · 10 min')).toBeVisible();
    expect(screen.getByText('1 of 1 finished · 5 min')).toBeVisible();

    // Every chart has a table twin.
    expect(screen.getAllByText('Show as a table').length).toBeGreaterThanOrEqual(6);

    expect(
      screen.getByRole('heading', { name: 'How apps hold your attention, and what this one does' }),
    ).toBeVisible();
    expect(screen.getByText(/No notifications, no account, no tracking/)).toBeVisible();
  });

  it('deletes the activity history in two taps and keeps progress', async () => {
    const user = userEvent.setup();
    await seedHistory();
    renderApp('/me/habits');
    await screen.findByText('1 of 2 finished · 10 min');

    await user.click(screen.getByRole('button', { name: 'Delete my activity history' }));
    expect(await fixtures.database.activity.count()).toBe(3);
    await user.click(screen.getByRole('button', { name: 'Tap again to delete it' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Activity history deleted.');
    expect(await fixtures.database.activity.count()).toBe(0);
    expect(await fixtures.database.stats.count()).toBe(6);
    expect(await fixtures.database.logs.count()).toBe(12);
    expect(await screen.findByText(/This fills in as you open lessons/)).toBeVisible();
  });

  it('starts empty without charts of nothing', async () => {
    renderApp('/me/habits');
    expect(
      await screen.findByText('Your habits show up here after a few days of study.'),
    ).toBeVisible();
    expect(tile('Days studied')).toHaveTextContent('0');
    expect(tile('Chance of tomorrow')).toHaveTextContent('–');
    expect(screen.queryByRole('heading', { name: 'When you study' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'What the app keeps' })).toBeVisible();
  });
});

describe('Me and Settings', () => {
  it('opens on a profile with the way to habits and settings', async () => {
    await seedHistory();
    renderApp('/me');
    expect(await screen.findByText('Learning Mandarin')).toBeVisible();
    expect(await screen.findByText(/Simplified · Studying since/)).toBeVisible();
    expect(screen.getByRole('link', { name: /^Your habits/ })).toHaveAttribute(
      'href',
      '/me/habits',
    );
    expect(screen.getAllByRole('link', { name: /^Settings/ })[0]).toHaveAttribute(
      'href',
      '/me/settings',
    );
  });

  it('says where the record starts for a new learner', async () => {
    renderApp('/me');
    expect(await screen.findByText(/Your first lesson starts the record\./)).toBeVisible();
  });

  it('keeps every setting in sections with a row of links to each', async () => {
    const user = userEvent.setup();
    renderApp('/me/settings');
    const jump = await screen.findByRole('navigation', { name: 'Go to' });
    expect(
      within(jump)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href')),
    ).toEqual([
      '#settings-appearance',
      '#settings-learning',
      '#settings-voice',
      '#settings-ai',
      '#settings-offline',
      '#settings-data',
      '#settings-language',
    ]);
    await user.click(screen.getByRole('switch', { name: /^Underline words/ }));
    await user.click(screen.getByRole('switch', { name: /^Save everything for offline/ }));
    await user.click(
      within(screen.getByRole('group', { name: 'New review cards a day' })).getByRole('button', {
        name: '20',
      }),
    );
    expect(readSettings(localStorage)).toMatchObject({
      statusUnderlines: false,
      offlineAuto: false,
      newPerDay: 20,
    });
    expect(screen.getByText(/Not measured yet/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Delete my activity history' })).toBeVisible();
  });
});
