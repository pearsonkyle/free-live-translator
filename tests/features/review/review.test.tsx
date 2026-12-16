import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import { addDays, dayKey } from '../../../src/engines/progress/days';
import { newCardRow, rateCard } from '../../../src/engines/srs/srs';
import { renderApp } from '../../app/renderApp';
import { word } from '../../data/rows';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

describe('review', () => {
  it('teaches new HSK 1 words, most frequent first, with keys and undo', async () => {
    const user = userEvent.setup();
    renderApp('/review');
    const start = await screen.findByRole('button', { name: 'Review 10 cards' });
    const today = screen.getByRole('region', { name: 'Today' });
    expect(within(today).getByText('New words').nextElementSibling).toHaveTextContent('10');

    await user.click(start);
    const session = await screen.findByRole('region', { name: 'Review session' });
    expect(within(session).getByText('What does it mean, and how is it said?')).toBeInTheDocument();
    expect(within(session).getByText('New word')).toBeInTheDocument();
    expect(within(session).getByText('我')).toBeInTheDocument();
    expect(within(session).queryByText('me')).toBeNull();

    await user.keyboard(' ');
    expect(within(session).queryByText('me')).toBeNull();
    const choices = within(
      within(session).getByRole('group', { name: 'Choose an answer' }),
    ).getAllByRole('button');
    expect(choices).toHaveLength(4);
    await user.keyboard(String(1 + choices.findIndex((choice) => within(choice).queryByText('I'))));
    expect(await within(session).findByText('me')).toBeInTheDocument();
    expect(within(session).getAllByText('wǒ').length).toBeGreaterThan(0);
    const good = within(session).getByRole('button', { name: 'Good, next in 10m' });
    expect(good).toBeInTheDocument();

    await user.keyboard('3');
    expect(await within(session).findByText('在')).toBeInTheDocument();
    expect(within(session).getByText('1 done · 9 left')).toBeInTheDocument();
    await waitFor(async () => {
      expect((await fixtures.database.cards.get('我|recognise|zh-Hans'))?.reps).toBe(1);
    });
    expect((await fixtures.database.stats.get(dayKey(Date.now())))?.xp).toBe(1);

    await user.keyboard('z');
    expect(await within(session).findByText('me')).toBeInTheDocument();
    await waitFor(async () => {
      expect(await fixtures.database.cards.count()).toBe(0);
    });
    expect((await fixtures.database.stats.get(dayKey(Date.now())))?.xp).toBe(0);

    await user.click(within(session).getByRole('button', { name: /^Easy, next in/ }));
    expect(await within(session).findByText('在')).toBeInTheDocument();
    expect((await fixtures.database.cards.get('我|recognise|zh-Hans'))?.state).toBe(2);

    await user.click(within(session).getByRole('button', { name: 'Finish' }));
    expect(await screen.findByRole('button', { name: 'Review 9 cards' })).toBeInTheDocument();
  });

  it('sends saved words from My words to review', async () => {
    const user = userEvent.setup();
    await fixtures.database.words.put(
      word('工作', 1, { romanisation: 'gōng zuò', gloss: 'to work', source: 'reader' }),
    );
    renderApp('/review');
    const inbox = await screen.findByRole('region', { name: 'My words' });
    expect(await within(inbox).findByText('to work')).toBeInTheDocument();
    expect(within(inbox).getByText('Reader')).toBeInTheDocument();
    await user.click(within(inbox).getByRole('button', { name: 'Review: 工作' }));
    await waitFor(async () => {
      expect(await fixtures.database.cards.get('工作|recognise|zh-Hans')).toMatchObject({
        decks: ['saved'],
        state: 0,
      });
    });
    expect((await fixtures.database.words.get('工作'))?.status).toBe('review');
    expect(await within(inbox).findByText(/Save words from the dictionary/)).toBeInTheDocument();
  });

  it('turns decks on and off, and says when nothing is left', async () => {
    const user = userEvent.setup();
    renderApp('/review');
    const hsk1 = await screen.findByRole('switch', { name: 'Learn new words from HSK 1' });
    expect(hsk1).toBeChecked();
    expect(await screen.findByText('13 of 13 not started')).toBeInTheDocument();
    await user.click(hsk1);
    expect(await screen.findByText(/Nothing to review yet/)).toBeInTheDocument();
    expect((await fixtures.database.meta.get('review.decks'))?.value).toEqual([]);

    await user.click(
      screen.getByRole('switch', { name: 'Learn new words from Cantonese survival' }),
    );
    expect(await screen.findByRole('button', { name: 'Review 10 cards' })).toBeInTheDocument();
  });

  it('blocks a pass after a wrong choice, even through keyboard shortcuts and undo', async () => {
    const user = userEvent.setup();
    renderApp('/review');
    await user.click(await screen.findByRole('button', { name: 'Review 10 cards' }));
    const group = await screen.findByRole('group', { name: 'Choose an answer' });
    const wrong = within(group)
      .getAllByRole('button')
      .find((choice) => !within(choice).queryByText('I'));
    if (!wrong) throw new Error('Missing distractor');
    await user.click(wrong);
    expect(screen.getByText('Review again · I')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Easy,/ })).toBeNull();
    await user.keyboard('34');
    expect(await fixtures.database.cards.count()).toBe(0);
    await user.keyboard('{Enter}');
    await waitFor(async () => {
      expect((await fixtures.database.logs.toArray())[0]?.rating).toBe(1);
    });
    await user.keyboard('z');
    expect(await screen.findByText('Review again · I')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Good,/ })).toBeNull();
  });

  it('shows Cantonese survival words with Jyutping and Hong Kong characters', async () => {
    const user = userEvent.setup();
    useSettings.getState().update({ track: 'cantonese', script: 'traditional' });
    renderApp('/review');
    await user.click(await screen.findByRole('button', { name: 'Review 10 cards' }));
    const session = await screen.findByRole('region', { name: 'Review session' });
    expect(within(session).getByText('你')).toBeInTheDocument();
    await user.click(within(session).getByRole('button', { name: 'hello' }));
    expect(await within(session).findByText('hello')).toBeInTheDocument();
    expect(within(session).getByText('nei5').closest('ruby')).toHaveClass('t5');
  });

  it('waits after the day’s new words, and offers more', async () => {
    const user = userEvent.setup();
    useSettings.getState().update({ newPerDay: 5 });
    const now = Date.now();
    const answered = rateCard(
      newCardRow({ word: '工作', face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] }, now - 5000),
      4,
      now - 4000,
      'review',
    );
    await fixtures.database.cards.put(answered.card);
    await fixtures.database.logs.put(answered.log);
    renderApp('/review');
    await user.click(await screen.findByRole('button', { name: 'Review 4 cards' }));
    const session = await screen.findByRole('region', { name: 'Review session' });
    for (let i = 0; i < 4; i += 1) {
      const meaning = ['I', 'to exist', 'China', 'you (informal)'][i] ?? '';
      await user.click(await within(session).findByRole('button', { name: meaning }));
      await user.click(within(session).getByRole('button', { name: /^Easy/ }));
    }
    const done = await screen.findByRole('region', { name: 'Session done' });
    expect(within(done).getByText('You answered 4 cards in 1 minute.')).toBeInTheDocument();
    expect(within(done).getByText('+4 XP')).toBeInTheDocument();
    await user.click(within(done).getByRole('button', { name: 'Learn 8 more now' }));
    expect(await screen.findByRole('region', { name: 'Review session' })).toBeInTheDocument();
  });

  it('keeps one save action in the word sheet and leaves scheduling to My Words', async () => {
    const user = userEvent.setup();
    renderApp('/dictionary?q=coffee');
    await user.click(await screen.findByRole('button', { name: /^咖啡/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Word' });
    expect(
      within(sheet).queryByRole('button', { name: /Add to review|In review|Recording/ }),
    ).toBeNull();
    await user.click(within(sheet).getByRole('button', { name: 'Save word' }));
    expect(await within(sheet).findByRole('button', { name: 'Saved' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await fixtures.database.words.get('咖啡')).toMatchObject({ status: 'inbox' });
    await user.click(within(sheet).getByRole('button', { name: 'Saved' }));
    await waitFor(async () => {
      expect(await fixtures.database.words.get('咖啡')).toMatchObject({ status: 'dismissed' });
    });
  });
});

describe('progress dashboard', () => {
  it('shows the streak, words known, the calendar, what is due and HSK coverage', async () => {
    const now = Date.now();
    const today = dayKey(now);
    await fixtures.database.stats.bulkPut(
      [0, 1, 2].map((back) => ({
        day: addDays(today, -back),
        xp: 25,
        reviews: 25,
        lessons: 0,
        seconds: 300,
        goal: 20,
        updatedAt: now,
      })),
    );
    let card = newCardRow(
      { word: '工作', face: 'recognise', lang: 'zh-Hans', decks: ['hsk1'] },
      now,
    );
    card = rateCard(card, 4, now - 2 * 86_400_000, 'review').card;
    await fixtures.database.cards.put(card);

    renderApp('/me');
    const progress = await screen.findByRole('region', { name: 'Progress' });
    expect(await within(progress).findByText('3 days')).toBeInTheDocument();
    expect(within(progress).getByText('Words known').nextElementSibling).toHaveTextContent('1');
    expect(within(progress).getByText('Characters known').nextElementSibling).toHaveTextContent(
      '2',
    );
    expect(within(progress).getByText('Minutes studied').nextElementSibling).toHaveTextContent(
      '15',
    );
    expect(
      within(progress).getByRole('img', { name: 'Daily goal: 25 of 20 XP' }),
    ).toBeInTheDocument();
    expect(
      within(progress).getByRole('img', { name: 'Studied on 3 of the last 126 days' }),
    ).toBeInTheDocument();
    expect(
      within(progress).getByRole('group', { name: /due in the next 14 days/ }),
    ).toBeInTheDocument();
    const hsk1 = await within(progress).findByRole('meter', { name: 'HSK 1' });
    expect(hsk1).toHaveAttribute('aria-valuenow', '1');
    expect(hsk1).toHaveAttribute('aria-valuemax', '13');
  });

  it('hides game parts in Classic', async () => {
    useSettings.getState().update({ experience: 'classic' });
    renderApp('/me');
    const progress = await screen.findByRole('region', { name: 'Progress' });
    expect(await within(progress).findByText('Study days')).toBeInTheDocument();
    expect(within(progress).queryByText('Streak')).toBeNull();
    expect(within(progress).queryByRole('img', { name: /Daily goal/ })).toBeNull();
    expect(within(progress).getByText(/once you start reviewing/)).toBeInTheDocument();
  });

  it('reviews writing on a pad and suggests a rating from the score', async () => {
    const user = userEvent.setup();
    useSettings.getState().update({ faceWrite: true, newPerDay: 0 });
    const now = Date.now();
    const written = rateCard(
      newCardRow({ word: '好', face: 'write', lang: 'zh-Hans', decks: ['saved'] }, now - 3e8),
      3,
      now - 3e8,
      'review',
    ).card;
    await fixtures.database.cards.put({ ...written, due: now - 1000 });
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 100,
      height: 100,
      right: 100,
      bottom: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    try {
      renderApp('/review');
      await user.click(await screen.findByRole('button', { name: /^Review 1 card/ }));
      const session = await screen.findByRole('region', { name: 'Review session' });
      expect(within(session).getByText('Write it')).toBeInTheDocument();
      const pad = await within(session).findByRole('img', { name: 'Writing square for 好' });
      // The fixture's one stroke: (0, 0) to (1, 1) in Hanzi Writer units.
      const at = (x: number, y: number) => ({
        clientX: x,
        clientY: y,
        pointerId: 1,
        isPrimary: true,
        button: 0,
      });
      fireEvent.pointerDown(pad, at(0, 87.9));
      fireEvent.pointerMove(pad, at(0.1, 87.8));
      fireEvent.pointerUp(pad, at(0.1, 87.8));
      await user.click(within(session).getByRole('button', { name: 'Check' }));
      expect(await within(session).findByText(/^Suggested rating: /)).toBeInTheDocument();
      expect(session.querySelector('.btn.rating.suggested')).not.toBeNull();
      await user.keyboard('{Enter}');
      await waitFor(async () => {
        expect((await fixtures.database.cards.get('好|write|zh-Hans'))?.reps).toBe(2);
      });
    } finally {
      vi.restoreAllMocks();
    }
  });
});
