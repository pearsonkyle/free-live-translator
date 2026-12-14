import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettings } from '../../../src/app/settings';
import { db } from '../../../src/data/db';
import { drillProgressId } from '../../../src/data/drills';
import { CONFUSABLES } from '../../../src/engines/shapes/confusables';
import { drillQuestions, firstMeaning } from '../../../src/features/lookalikes/drill';
import { graphLayout, percent } from '../../../src/features/lookalikes/layout';
import { WORDS } from '../../../src/features/learn/courseData';
import { renderApp } from '../../app/renderApp';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures({ shapes: true });

const GLOSSES: Record<string, string> = {
  己: 'oneself',
  已: 'already',
  巳: 'sixth earthly branch',
  好: 'good',
  妈: 'mum',
  她: 'she',
  吗: 'question particle',
};
const SHAPES: Record<string, string> = { 好: '妈她', 妈: '吗好', 己: '已巳' };

describe('the look-alikes drill questions', () => {
  const source = {
    groups: ['己已巳', '未末'],
    known: ['好', '妈'],
    shapes: (char: string) => Array.from(SHAPES[char] ?? ''),
    gloss: (char: string) => GLOSSES[char] ?? null,
    seed: 's',
  };

  it('starts with the character asked for and its nearest look-alike', () => {
    const questions = drillQuestions({ ...source, focus: '好' });
    expect(questions[0]?.answer).toBe('好');
    expect(questions[1]?.answer).toBe('妈');
    expect([...(questions[0]?.options ?? [])].sort()).toEqual(['好', '妈', '她'].sort());
  });

  it('asks each character once, only with meanings to ask by', () => {
    const questions = drillQuestions(source);
    const answers = questions.map((question) => question.answer);
    expect(new Set(answers).size).toBe(answers.length);
    // 未 and 末 have no meaning here, so that group is skipped.
    expect(answers).not.toContain('未');
    for (const question of questions) {
      expect(question.options).toContain(question.answer);
      expect(question.options.length).toBeGreaterThanOrEqual(2);
      expect(question.options.length).toBeLessThanOrEqual(4);
    }
    expect(questions.find((question) => question.curated)?.options.sort()).toEqual(
      ['己', '已', '巳'].sort(),
    );
    expect(drillQuestions(source)).toEqual(questions);
    expect(drillQuestions({ ...source, count: 1 })).toHaveLength(1);
  });

  it('never puts two characters with the same meaning in one question', () => {
    const questions = drillQuestions({
      ...source,
      gloss: (char) => (char === '巳' ? 'already' : (GLOSSES[char] ?? null)),
    });
    const curated = questions.find((question) => question.curated);
    expect(curated?.options).toHaveLength(2);
  });

  it('reads the first meaning of a definition', () => {
    expect(firstMeaning('already; then, afterwards')).toBe('already');
    expect(firstMeaning('')).toBeNull();
  });

  it('has curated groups of characters that look alike', () => {
    for (const group of CONFUSABLES) {
      expect(Array.from(group).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the neighbourhood graph', () => {
  it('draws more alike characters nearer, with thicker lines', () => {
    const [near, far] = graphLayout([
      { char: '已', score: 0.96 },
      { char: '巳', score: 0.6 },
    ]);
    const centre = { x: 160, y: 150 };
    const distance = (node: { x: number; y: number }) =>
      Math.hypot(node.x - centre.x, node.y - centre.y);
    expect(near && far).toBeTruthy();
    if (!near || !far) {
      return;
    }
    expect(distance(near)).toBeLessThan(distance(far));
    expect(near.weight).toBeGreaterThan(far.weight);
    // The most alike sits at the top.
    expect(near.x).toBeCloseTo(centre.x);
    expect(near.y).toBeLessThan(centre.y);
    expect(percent(0.956)).toBe(96);
    expect(percent(1.2)).toBe(100);
  });
});

describe('look-alikes on the character page', () => {
  it('lists look-alikes with how alike they are, and a way to practise them', async () => {
    renderApp(`/char/${encodeURIComponent('好')}`);
    const section = await screen.findByRole('region', { name: 'Look-alikes' });
    const links = within(section).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(
      expect.arrayContaining(['妈, mā, mother, 78% alike', '她, tā, she, 74% alike']),
    );
    expect(section.querySelector('svg.neighbour-graph')?.querySelectorAll('line')).toHaveLength(2);
    expect(
      within(section).getByRole('link', { name: 'Practise telling them apart' }),
    ).toHaveAttribute('href', `/practice/lookalikes?char=${encodeURIComponent('好')}`);
  });

  it('shows how a held look-alike is said and what it means, without leaving', async () => {
    useSettings.getState().update({ track: 'both' });
    renderApp(`/char/${encodeURIComponent('好')}`);
    const section = await screen.findByRole('region', { name: 'Look-alikes' });
    expect(section).toHaveTextContent('Hold one to see how it is said and what it means.');
    const mum = within(section).getByRole('link', { name: /^妈/ });
    fireEvent.pointerDown(mum, { button: 0, clientX: 10, clientY: 10 });
    const tip = await screen.findByRole('tooltip');
    expect(tip).toHaveTextContent('妈');
    expect(within(tip).getByText('mā')).toHaveClass('reading', 'mandarin');
    expect(within(tip).getByText('maa1')).toHaveClass('reading', 'cantonese');
    expect(within(tip).getByText('mother')).toBeInTheDocument();
    // Letting go is not a tap: the page stays.
    fireEvent.pointerUp(mum);
    fireEvent.click(mum);
    expect(screen.getByRole('heading', { level: 1, name: '好' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('tooltip')).toBeNull();
    });
    // A right click shows it too; a tap still goes to the character.
    fireEvent.contextMenu(within(section).getByRole('link', { name: /^她/ }));
    expect(within(await screen.findByRole('tooltip')).getByText('she')).toBeInTheDocument();
    fireEvent.pointerDown(mum, { button: 0 });
    fireEvent.pointerUp(mum);
    fireEvent.click(mum);
    expect(await screen.findByRole('heading', { level: 1, name: '妈' })).toBeInTheDocument();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('points to the download for characters the common set does not cover', async () => {
    renderApp(`/char/${encodeURIComponent('女')}`);
    const section = await screen.findByRole('region', { name: 'Look-alikes' });
    expect(section).toHaveTextContent('Look-alikes for every character');
    expect(within(section).getByRole('link', { name: 'Offline library' })).toBeInTheDocument();
  });
});

describe('the look-alikes drill page', () => {
  /** Course meanings first (single characters, as the drill takes them), then the fixture dictionary's. */
  const answers: Record<string, string> = {
    ...Object.fromEntries(
      [...WORDS.values()]
        .filter((ref) => ref.lang === 'zh-Hans' && Array.from(ref.word.word).length === 1)
        .map((ref) => [ref.word.gloss, ref.word.word]),
    ),
    'good; well': '好',
    mum: '妈',
    'she; her': '她',
    'he; him': '他',
    person: '人',
    eight: '八',
    'also; too': '也',
    '(question particle)': '吗',
  };

  it('asks by meaning, shows what each one is, and saves the round', async () => {
    renderApp(`/practice/lookalikes?char=${encodeURIComponent('好')}`);
    const first = await screen.findByRole('heading', { name: 'Which one means "good; well"?' });
    expect(first).toBeInTheDocument();
    let asked = 0;
    for (;;) {
      const done = screen.queryByText(/ right\.$/);
      if (done) {
        break;
      }
      const prompt = screen.getByRole('heading', { name: /^Which one means/ });
      const meaning = /"(.*)"/.exec(prompt.textContent)?.[1] ?? '';
      const answer = answers[meaning] ?? `no answer for ${meaning}`;
      fireEvent.click(screen.getByRole('button', { name: answer }));
      const feedback = screen.getByRole('status');
      expect(within(feedback).getByRole('link', { name: answer })).toBeInTheDocument();
      fireEvent.click(within(feedback).getByRole('button', { name: 'Continue' }));
      asked += 1;
      expect(asked).toBeLessThanOrEqual(8);
    }
    expect(screen.getByText(`${String(asked)} of ${String(asked)} right.`)).toBeInTheDocument();
    await waitFor(async () => {
      expect((await db().progress.get(drillProgressId('lookalikes')))?.best).toBe(100);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Another round' }));
    expect(await screen.findByRole('heading', { name: /^Which one means/ })).toBeInTheDocument();
  });

  it('shows a held choice without choosing it, and does not score a peeked answer', async () => {
    renderApp(`/practice/lookalikes?char=${encodeURIComponent('好')}`);
    await screen.findByRole('heading', { name: 'Which one means "good; well"?' });
    expect(
      screen.getByText('Not sure? Hold a character to see how it is said and what it means.'),
    ).toBeInTheDocument();
    const good = screen.getByRole('button', { name: '好' });
    fireEvent.pointerDown(good, { button: 0 });
    const tip = await screen.findByRole('tooltip');
    expect(within(tip).getByText('hǎo')).toBeInTheDocument();
    fireEvent.pointerUp(good);
    fireEvent.click(good);
    expect(good).toHaveAttribute('aria-pressed', 'false');
    fireEvent.pointerDown(good, { button: 0 });
    fireEvent.pointerUp(good);
    fireEvent.click(good);
    expect(good).toHaveClass('answer-right');
    expect(
      screen.getByText('You peeked at this one, so it does not count as right.'),
    ).toBeInTheDocument();
  });

  it('marks a wrong pick and the right one', async () => {
    renderApp(`/practice/lookalikes?char=${encodeURIComponent('好')}`);
    await screen.findByRole('heading', { name: 'Which one means "good; well"?' });
    fireEvent.click(screen.getByRole('button', { name: '妈' }));
    expect(screen.getByRole('button', { name: '妈' })).toHaveClass('answer-wrong');
    expect(screen.getByRole('button', { name: '好' })).toHaveClass('answer-right');
    expect(fixtures.database).toBeDefined();
  });
});

describe('draw to search', () => {
  const SIZE = 200;
  beforeEach(() => {
    vi.spyOn(SVGElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: SIZE,
      height: SIZE,
      right: SIZE,
      bottom: SIZE,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the closest characters to a drawing and links to them', async () => {
    renderApp('/dictionary');
    const pad = await screen.findByRole('img', { name: 'Drawing square for searching' });
    expect(screen.getByText('Draw a character to see the closest ones.')).toBeInTheDocument();
    const stroke = (x1: number, y1: number, x2: number, y2: number) => {
      fireEvent.pointerDown(pad, { clientX: x1, clientY: y1, pointerId: 1, isPrimary: true });
      fireEvent.pointerMove(pad, { clientX: x2, clientY: y2, pointerId: 1, isPrimary: true });
      fireEvent.pointerUp(pad, { clientX: x2, clientY: y2, pointerId: 1, isPrimary: true });
    };
    stroke(100, 40, 40, 180);
    const results = await screen.findByText('Closest characters');
    const links = within(results.parentElement ?? document.body).getAllByRole('link');
    // The fixture's shapes all tie, so stroke counts decide: one stroke drawn,
    // and the two-stroke characters come first.
    expect(
      links
        .slice(0, 2)
        .map((link) => link.textContent)
        .sort(),
    ).toEqual(['人', '入']);
    expect(links[0]).toHaveAttribute('href', expect.stringMatching(/^\/char\//));
    // Six strokes are furthest from one.
    expect(
      links
        .slice(-2)
        .map((link) => link.textContent)
        .sort(),
    ).toEqual(['妈', '好'].sort());
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Draw a character to see the closest ones.')).toBeInTheDocument();
  });
});
