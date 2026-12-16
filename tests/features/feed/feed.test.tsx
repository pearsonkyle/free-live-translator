import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import { feedItems, PAGE_SIZE, type FeedSource } from '../../../src/features/feed/feedItems';
import { FEED_MESSAGES } from '../../../src/features/feed/messages';
import { saveWord } from '../../../src/features/words/saved';
import { renderApp } from '../../app/renderApp';
import { activity } from '../../data/rows';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

const SOURCE: FeedSource = {
  clips: ['cafe', 'office'],
  words: ['w1', 'w2', 'w3', 'w4', 'w5'],
  stories: ['s1'],
  lookalikes: [{ answer: '己', options: ['己', '已', '巳'] }],
  due: 0,
  inbox: 0,
  seed: '2026-12-11',
};

describe('the feed', () => {
  it('is the same for the same day and mixes every kind', () => {
    const one = feedItems(SOURCE, 2);
    expect(feedItems(SOURCE, 2)).toEqual(one);
    expect(one).toHaveLength(2 * PAGE_SIZE);
    expect(new Set(one.map((item) => item.kind))).toEqual(
      new Set(['clip', 'word', 'lookalike', 'story']),
    );
    expect(new Set(one.map((item) => item.key)).size).toBe(one.length);
    expect(feedItems({ ...SOURCE, seed: '2026-12-12' }, 2)).not.toEqual(one);
  });

  it('goes through every word before repeating one', () => {
    const words = feedItems(SOURCE, 3).flatMap((item) => (item.kind === 'word' ? [item.id] : []));
    expect(new Set(words.slice(0, 5)).size).toBe(5);
    expect(new Set(words.slice(5, 10)).size).toBe(5);
  });

  it('nudges to review and to saved words near the top', () => {
    const items = feedItems({ ...SOURCE, due: 4, inbox: 2 }, 2);
    expect(items[2]).toEqual({ kind: 'review', key: 'review', count: 4 });
    expect(items.findIndex((item) => item.kind === 'inbox')).toBeLessThan(PAGE_SIZE);
    expect(items.filter((item) => item.kind === 'review')).toHaveLength(1);
  });

  it('fills empty kinds with words, and is empty with nothing at all', () => {
    const items = feedItems({ ...SOURCE, clips: [], stories: [], lookalikes: [] }, 1);
    expect(items.every((item) => item.kind === 'word')).toBe(true);
    expect(items).toHaveLength(PAGE_SIZE);
    expect(feedItems({ ...SOURCE, clips: [], stories: [], lookalikes: [], words: [] }, 1)).toEqual(
      [],
    );
  });

  it('has its text in every language', () => {
    for (const messages of Object.values(FEED_MESSAGES)) {
      expect(messages.due(3)).toContain('3');
      expect(messages.which('x')).toContain('x');
    }
  });
});

describe('the For you page', () => {
  it('shows scenes and words without playing anything, and adds more at the end', async () => {
    renderApp('/feed');
    expect(await screen.findByRole('tab', { name: 'For you' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const watch = await screen.findAllByRole('link', { name: 'Watch' });
    expect(watch[0]?.getAttribute('href')).toMatch(/^\/clips\//);
    expect(document.querySelector('video, audio, iframe')).toBeNull();
    const before = screen.getAllByRole('article').length;
    expect(before).toBeGreaterThanOrEqual(2 * PAGE_SIZE - 2);
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getAllByRole('article').length).toBeGreaterThan(before);
  });

  it('saves a word from a card into My words', async () => {
    renderApp('/feed');
    const save = (await screen.findAllByRole('button', { name: /^Save / }))[0];
    if (!save) {
      throw new Error('no word card');
    }
    const word = save.textContent.replace(/^Save /, '');
    fireEvent.click(save);
    await waitFor(async () => {
      expect((await fixtures.database.words.toArray()).map((row) => row.source)).toEqual(['feed']);
    });
    const tab = await screen.findByRole('tab', { name: /My words\s*1/ });
    fireEvent.click(tab);
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText(word)).toBeTruthy();
    expect(within(panel).getByText('For you')).toBeTruthy();
  });

  it('points to saved words and due cards first', async () => {
    await saveWord({
      word: '工作',
      romanisation: 'gōng zuò',
      gloss: 'work',
      lang: 'zh-Hans',
      source: 'clip:office',
    });
    renderApp('/feed');
    expect(await screen.findByText('1 saved word is waiting.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Open My words' }));
    const panel = screen.getByRole('tabpanel');
    expect(within(panel).getByText('Clip')).toBeTruthy();
  });

  it('starts with the next lesson and leans towards what was finished before today', async () => {
    const clips = (): number => screen.queryAllByText('Scene', { selector: '.feed-kind' }).length;
    const first = renderApp('/feed');
    await screen.findByRole('link', { name: 'Start' });
    const usual = clips();
    first.unmount();

    const yesterday = new Date().setHours(0, 0, 0, 0) - 6 * 3_600_000;
    await fixtures.database.activity.bulkPut(
      Array.from({ length: 5 }, (_, i) =>
        activity(yesterday - i * 60_000, { kind: 'clip', ref: `c${String(i)}`, seconds: 240 }),
      ),
    );
    renderApp('/feed');
    const start = await screen.findByRole('link', { name: 'Start' });
    expect(start.getAttribute('href')).toMatch(/^\/learn\//);
    expect(within(start.closest('article') as HTMLElement).getByText('Next lesson')).toBeTruthy();
    await waitFor(() => {
      expect(clips()).toBeGreaterThan(usual);
    });
  });

  it('shows a word in one row, with its sound button on the right above Save', async () => {
    renderApp('/feed');
    const save = (await screen.findAllByRole('button', { name: /^Save / }))[0];
    const card = save?.closest('article');
    if (!save || !card) {
      throw new Error('no word card');
    }
    const row = card.querySelector('.feed-word');
    const main = row?.firstElementChild;
    // Picture, then the word with its reading, then the meaning.
    expect(main?.lastElementChild?.className).toContain('feed-word-gloss');
    expect(main?.querySelector('ruby rt')).toBeTruthy();
    // The sound button closes the row; Save sits in the row below it.
    expect(row?.lastElementChild).toBe(within(card).getByRole('button', { name: 'Play' }));
    expect(save.parentElement?.className).toBe('feed-foot');
    expect(row?.nextElementSibling).toBe(save.parentElement);
  });

  it('has no "Why this?" button on its cards', async () => {
    renderApp('/feed');
    await screen.findByRole('link', { name: 'Start' });
    expect(screen.queryByRole('button', { name: 'Why this?' })).toBeNull();
    expect(screen.queryByRole('button', { name: '?' })).toBeNull();
  });

  it('follows the Cantonese track', async () => {
    useSettings.getState().update({ track: 'cantonese' });
    renderApp('/feed');
    const watch = await screen.findAllByRole('link', { name: 'Watch' });
    expect(
      watch.every((link) =>
        ['/clips/dimsum', '/clips/river-hk', '/clips/orbit-hk', '/clips/echo-hk'].includes(
          link.getAttribute('href') ?? '',
        ),
      ),
    ).toBe(true);
  });
});
