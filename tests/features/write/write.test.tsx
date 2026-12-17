import { createRequire } from 'node:module';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../../src/data/db';
import { writingProgressId } from '../../../src/data/writing';
import type { Point } from '../../../src/engines/writing/geometry';
import { charModel, wordRating, type PadResult } from '../../../src/features/write/model';
import { WritingPad } from '../../../src/features/write/WritingPad';
import WritePage from '../../../src/features/write/WritePage';
import { learningFixtures } from '../words/learningSetup';

const require = createRequire(import.meta.url);
const data = (char: string) =>
  require(`hanzi-writer-data/${char}.json`) as { strokes: string[]; medians: number[][][] };
const model = (char: string) => charModel(char, data(char));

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

/** Draws a stroke on the pad with pointer events, in 0–1 pad units. */
function draw(pad: Element, stroke: readonly Point[]): void {
  const at = (p: Point) => ({
    clientX: p.x * SIZE,
    clientY: p.y * SIZE,
    pointerId: 1,
    isPrimary: true,
    button: 0,
  });
  const [first, ...rest] = stroke;
  if (!first) {
    return;
  }
  fireEvent.pointerDown(pad, at(first));
  for (const p of rest) {
    fireEvent.pointerMove(pad, at(p));
  }
  fireEvent.pointerUp(pad, at(rest[rest.length - 1] ?? first));
}

describe('writing pad', () => {
  it('scores a character written from memory, stroke by stroke', () => {
    const results: PadResult[] = [];
    const ten = model('十');
    render(<WritingPad model={ten} mode="free" onResult={(result) => results.push(result)} />);
    const pad = screen.getByRole('img', { name: 'Writing square for 十' });
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    for (const median of ten.medians) {
      draw(pad, median);
    }
    expect(screen.getByRole('status')).toHaveTextContent('2 of 2 strokes');
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(results).toHaveLength(1);
    expect(results[0]?.score.score).toBeGreaterThanOrEqual(85);
    expect(results[0]?.rating).toBe(4);
    expect(screen.getByRole('status')).toHaveTextContent(/out of 100/);
    // Scored strokes are marked, and the model's strokes are numbered.
    expect(pad.querySelectorAll('polyline.good')).toHaveLength(2);
    expect(pad.querySelectorAll('text.stroke-number')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Write it again' }));
    expect(screen.getByRole('status')).toHaveTextContent('0 of 2 strokes');
  });

  it('marks strokes written in the wrong order', () => {
    const results: PadResult[] = [];
    const ten = model('十');
    render(<WritingPad model={ten} mode="free" onResult={(result) => results.push(result)} />);
    const pad = screen.getByRole('img');
    draw(pad, ten.medians[1] ?? []);
    draw(pad, ten.medians[0] ?? []);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(results[0]?.rating).toBeLessThan(4);
    expect(screen.getByRole('status')).toHaveTextContent(/out of 100/);
  });

  it('accepts 好 in reverse stroke order without an order penalty and undoes the actual last stroke', () => {
    const results: PadResult[] = [];
    const hao = model('好');
    render(<WritingPad model={hao} mode="guided" onResult={(result) => results.push(result)} />);
    const pad = screen.getByRole('img');
    const reversed = [...hao.medians].reverse();
    draw(pad, reversed[0] ?? []);
    expect(pad.querySelector('path.done')).toHaveAttribute('d', hao.outlines.at(-1));
    draw(pad, reversed[0] ?? []);
    expect(pad.querySelectorAll('path.done')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(pad.querySelectorAll('path.done')).toHaveLength(0);
    for (const stroke of reversed) draw(pad, stroke);
    expect(results[0]?.score.score).toBe(100);
    expect(results[0]?.score.tips).toHaveLength(0);
  });
  it('flashes the closest stroke for one second and remembers misses separately', () => {
    vi.useFakeTimers();
    try {
      const hao = model('好');
      render(<WritingPad model={hao} mode="guided" />);
      const pad = screen.getByRole('img');
      const miss = (i: number) => {
        draw(pad, [...(hao.medians[i] ?? [])].reverse());
      };
      const advance = (ms: number) => {
        act(() => {
          vi.advanceTimersByTime(ms);
        });
      };
      miss(5);
      advance(999);
      expect(pad.querySelector('path.hint')).toHaveAttribute('d', hao.outlines[5]);
      advance(1);
      expect(pad.querySelector('path.hint')).toBeNull();
      miss(0);
      advance(1000);
      expect(pad.querySelector('path.hint')).toBeNull();
      miss(5);
      advance(2000);
      draw(pad, hao.medians[1] ?? []);
      expect(pad.querySelector('path.hint')).toHaveAttribute('d', hao.outlines[5]);
      draw(pad, hao.medians[5] ?? []);
      expect(pad.querySelector('path.hint')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('keeps a hint after two misses and counts it once', () => {
    const results: PadResult[] = [];
    const ten = model('十');
    render(<WritingPad model={ten} mode="guided" onResult={(result) => results.push(result)} />);
    const pad = screen.getByRole('img');
    expect(screen.getByRole('status')).toHaveTextContent('Stroke 1 of 2');
    const wrong = [...(ten.medians[0] ?? [])].reverse();
    draw(pad, wrong);
    expect(screen.getByRole('status')).toHaveTextContent('Not quite');
    draw(pad, wrong);
    expect(screen.getByRole('status')).toHaveTextContent('Follow the highlight');
    expect(pad.querySelector('path.hint')).not.toBeNull();
    draw(pad, ten.medians[0] ?? []);
    expect(screen.getByRole('status')).toHaveTextContent('Stroke 2 of 2');
    expect(pad.querySelectorAll('path.done')).toHaveLength(1);
    draw(pad, ten.medians[1] ?? []);
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ mode: 'guided', misses: 2, hints: 1, rating: 2 });
  });

  it('undoes and clears', () => {
    const ten = model('十');
    render(<WritingPad model={ten} mode="trace" />);
    const pad = screen.getByRole('img');
    expect(pad.querySelectorAll('path.model-stroke')).toHaveLength(2);
    draw(pad, ten.medians[0] ?? []);
    draw(pad, ten.medians[1] ?? []);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('status')).toHaveTextContent('1 of 2 strokes');
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('status')).toHaveTextContent('0 of 2 strokes');
  });

  it('rates a word by its characters', () => {
    expect(wordRating([4, 4])).toBe(4);
    expect(wordRating([4, 3])).toBe(3);
    expect(wordRating([2, 1])).toBe(1);
    expect(wordRating([])).toBe(1);
  });
});

describe('writing page', () => {
  const fixtures = learningFixtures();

  function renderAt(path: string) {
    return render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/write/:char" element={<WritePage />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it('saves a written character', async () => {
    renderAt('/write/好');
    const pad = await screen.findByRole('img', { name: 'Writing square for 好' });
    expect(screen.getByRole('link', { name: 'About this character' })).toHaveAttribute(
      'href',
      '/char/%E5%A5%BD',
    );
    fireEvent.click(screen.getByRole('button', { name: 'From memory' }));
    // The fixture's one stroke runs from (0, 0) to (1, 1) in Hanzi Writer units.
    const redrawn = await screen.findByRole('img', { name: 'Writing square for 好' });
    expect(redrawn).not.toBe(pad);
    draw(redrawn, [
      { x: 0, y: 900 / 1024 },
      { x: 0.002, y: 899 / 1024 },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByRole('heading', { name: 'Your writing' })).toBeInTheDocument();
    await waitFor(async () => {
      const progress = await fixtures.database.progress.get(writingProgressId('好'));
      expect(progress?.attempts).toBe(1);
    });
    expect((await db().stats.toArray())[0]?.xp).toBe(3);
    // From memory is the last step.
    expect(screen.queryByRole('button', { name: /Try the next step/ })).toBeNull();
  });

  it('says when a character has no stroke data', async () => {
    renderAt('/write/中');
    expect(await screen.findByText(/no stroke data/)).toBeInTheDocument();
  });
});
