import { webcrypto } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { chunkTimed } from '../../src/engines/media/chunk';
import { parseCues, parseTime } from '../../src/engines/media/cues';
import { fingerprint } from '../../src/engines/media/fingerprint';

const SRT = `1
00:00:01,000 --> 00:00:03,500
你好！
Hello!

2
00:00:04,000 --> 00:00:06,250
<i>我叫</i>
小明。

3
00:00:07,000 --> 00:00:08,000
Just English
`;

const VTT = `WEBVTT
Kind: captions

NOTE a comment
00:00:09.000 --> 00:00:10.000 is not a cue here

intro
00:01.500 --> 00:03.000 align:start
你在哪儿工作？

00:00:04.000 --> 00:00:05.000
{\\an8}我在银行工作。
`;

describe('subtitle cues', () => {
  it('read times in both formats', () => {
    expect(parseTime('00:00:01,000')).toBe(1);
    expect(parseTime('01:02:03.450')).toBeCloseTo(3723.45);
    expect(parseTime('02:03.5')).toBeCloseTo(123.5);
    expect(parseTime('nonsense')).toBeNull();
  });

  it('keep Chinese as the line and English as its translation', () => {
    expect(parseCues(SRT)).toEqual([
      { start: 1, end: 3.5, text: '你好！', translation: 'Hello!' },
      { start: 4, end: 6.25, text: '我叫小明。', translation: '' },
      { start: 7, end: 8, text: 'Just English', translation: '' },
    ]);
  });

  it('skip WebVTT headers, notes, settings and tags', () => {
    expect(parseCues(`\uFEFF${VTT}`)).toEqual([
      { start: 1.5, end: 3, text: '你在哪儿工作？', translation: '' },
      { start: 4, end: 5, text: '我在银行工作。', translation: '' },
    ]);
  });

  it('read Windows line ends and sort by time', () => {
    const text =
      '2\r\n00:00:05,000 --> 00:00:06,000\r\n二\r\n\r\n1\r\n00:00:01,000 --> 00:00:02,000\r\n一\r\n';
    expect(parseCues(text).map((cue) => cue.text)).toEqual(['一', '二']);
  });
});

/** Lines of `length` seconds with `gap` seconds between, the given gaps overriding. */
function timeline(count: number, length = 4, gap = 1, wide: Record<number, number> = {}) {
  const out: { start: number; end: number; i: number }[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    at += i === 0 ? 0 : (wide[i] ?? gap);
    out.push({ start: at, end: at + length, i });
    at += length;
  }
  return out;
}

describe('study parts', () => {
  it('keep a short recording whole', () => {
    expect(chunkTimed(timeline(20))).toHaveLength(1);
    expect(chunkTimed([])).toEqual([]);
  });

  it('cut at the widest pause two to three minutes in', () => {
    // 5 s per line: line 30 starts near 150 s; a long pause before line 28.
    const lines = timeline(80, 4, 1, { 28: 6 });
    const parts = chunkTimed(lines);
    expect(parts[0]?.at(-1)?.i).toBe(27);
    expect(parts[1]?.[0]?.i).toBe(28);
    expect(parts.flat()).toHaveLength(lines.length);
    for (const part of parts) {
      const first = part[0];
      const last = part.at(-1);
      expect((last?.end ?? 0) - (first?.start ?? 0)).toBeLessThanOrEqual(185);
    }
  });

  it('join a short tail to the part before', () => {
    const lines = timeline(40); // 199 s: cut at 120 s, leaving 79 s
    const parts = chunkTimed(lines, { min: 120, max: 180, tail: 90 });
    expect(parts).toHaveLength(1);
    expect(chunkTimed(lines, { min: 120, max: 180, tail: 10 })).toHaveLength(2);
  });

  it('move on past a line longer than a part', () => {
    const lines = [
      { start: 0, end: 300 },
      { start: 301, end: 302 },
      { start: 500, end: 501 },
    ];
    const parts = chunkTimed(lines, { tail: 0 });
    expect(parts.flat()).toHaveLength(3);
    expect(parts.length).toBeGreaterThanOrEqual(2);
  });
});

describe('file fingerprints', () => {
  const subtle = webcrypto.subtle as unknown as SubtleCrypto;

  it('are the same for the same bytes and differ when an end changes', async () => {
    const bytes = new Uint8Array(200 * 1024).map((_value, i) => i % 251);
    const one = await fingerprint(new Blob([bytes]), subtle);
    expect(one).toMatch(/^[0-9a-f]{24}$/);
    expect(await fingerprint(new Blob([bytes.slice()]), subtle)).toBe(one);
    const changed = bytes.slice();
    changed[changed.length - 1] = 7;
    expect(await fingerprint(new Blob([changed]), subtle)).not.toBe(one);
    expect(await fingerprint(new Blob([bytes.subarray(0, 1000)]), subtle)).not.toBe(one);
  });
});
