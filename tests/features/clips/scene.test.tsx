import { wordWindow } from '../../../src/engines/voice/timing';
import {
  actorTake,
  wordSlots,
  onsets,
  transcript,
} from '../../../src/features/clips/scene/WordReplay';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import scenes from '../../../content/clips/scenes.json';
import { sceneClipSchema } from '../../../src/content/clips';
import { SceneArt } from '../../../src/features/clips/scene/SceneArt';
import { SceneCaption } from '../../../src/features/clips/scene/SceneCaption';
import { beatSyllable, mouthAt, syllableAt } from '../../../src/features/clips/scene/timing';
import { momentAt } from '../../../src/features/clips/scene/useSceneLine';
import type { WaveLine, WaveSyllable } from '../../../src/features/talk/waveLine';

const syllables: WaveSyllable[] = [
  { reading: 'nǐ', tone: 3, start: 0.1, end: 0.3 },
  { reading: 'hǎo', tone: 3, start: 0.35, end: 0.6 },
];

const line: WaveLine = { bars: [], syllables, duration: 0.7, startedAt: 0 };

describe('scene timing', () => {
  it('finds the syllable being said, and none between syllables', () => {
    expect(syllableAt(syllables, 0.05)).toBe(-1);
    expect(syllableAt(syllables, 0.2)).toBe(0);
    expect(syllableAt(syllables, 0.32)).toBe(-1);
    expect(syllableAt(syllables, 0.5)).toBe(1);
    expect(syllableAt(syllables, 0.65)).toBe(-1);
  });

  it('opens the mouth at the start of a syllable, half opens it after, and closes it between', () => {
    expect(mouthAt(syllables, 0.05)).toBe('closed');
    expect(mouthAt(syllables, 0.15)).toBe('open');
    expect(mouthAt(syllables, 0.27)).toBe('mid');
    expect(mouthAt(syllables, 0.33)).toBe('closed');
  });

  it('follows a line to its end', () => {
    expect(momentAt(line, 0)).toEqual({ syllable: -1, reached: 0, mouth: 'closed', done: false });
    expect(momentAt(line, 0.4)).toEqual({ syllable: 1, reached: 2, mouth: 'open', done: false });
    expect(momentAt(line, 0.8)).toEqual({ syllable: -1, reached: 2, mouth: 'closed', done: true });
  });

  it('lands a beat on the first syllable of its word, skipping punctuation', () => {
    expect(beatSyllable('你好！你想喝什么？', { word: '喝', prop: 'tea' })).toBe(4);
    expect(beatSyllable('我要一杯咖啡。', { word: '咖啡', prop: 'coffee' })).toBe(4);
    expect(beatSyllable('你好！', { word: '你好', gesture: 'wave' })).toBe(0);
    expect(beatSyllable('你好！', undefined)).toBe(-1);
    expect(beatSyllable('你好！', { word: '再见', gesture: 'wave' })).toBe(-1);
  });
});

describe('scene beats', () => {
  const base = scenes.clips[0];
  const first = base?.lines[0];
  if (!base || !first) {
    throw new Error('no scenes');
  }

  it('need their word in the line, and a thing or a gesture', () => {
    const inLine = { ...base, lines: [{ ...first, beat: { word: '你好', gesture: 'wave' } }] };
    expect(
      sceneClipSchema.safeParse({ ...inLine, lines: [...inLine.lines, ...base.lines] }).success,
    ).toBe(true);
    const missing = {
      ...base,
      lines: [{ ...first, beat: { word: '飞机', prop: 'car' } }, ...base.lines],
    };
    expect(sceneClipSchema.safeParse(missing).success).toBe(false);
    const empty = { ...base, lines: [{ ...first, beat: { word: '你好' } }, ...base.lines] };
    expect(sceneClipSchema.safeParse(empty).success).toBe(false);
  });
});

describe('scene picture', () => {
  const speakers = [
    { id: 'ming', name: 'A', zh: '甲', spot: 'left' as const },
    { id: 'wang', name: 'B', zh: '乙', spot: 'right' as const },
  ];

  it('cuts in to the thing being talked about, with its word and reading', () => {
    const { container } = render(
      <SceneArt
        scene="cafe"
        speakers={speakers}
        speaking="ming"
        live={{
          playing: true,
          mouth: 'open',
          face: 'happy',
          gesture: null,
          closeUp: { prop: 'coffee', word: '咖啡', reading: 'kāfēi', lang: 'zh-Hans' },
        }}
      />,
    );
    const closeUp = container.querySelector('.scene-closeup');
    expect(closeUp?.textContent).toContain('咖啡');
    expect(closeUp?.textContent).toContain('kāfēi');
    expect(container.querySelectorAll('.cel-actor.talking')).toHaveLength(1);
    // The animated card must not carry the placing transform (CSS would replace it).
    expect(closeUp?.getAttribute('transform')).toBeNull();
    expect(closeUp?.parentElement?.getAttribute('transform')).toBe('translate(134 5)');
    // Each portrait has its own blink layer.
    expect(container.querySelector('svg')?.classList.contains('playing')).toBe(true);
    expect(container.querySelectorAll('.cel-lids')).toHaveLength(2);
  });

  it('animates just the speaking painted face and respects reduced motion', () => {
    const people = [
      { id: 'mark', spot: 'left' as const, name: 'Mark', zh: '马克' },
      { id: 'li', spot: 'right' as const, name: 'Li', zh: '小李' },
    ];
    const scene = (still: boolean) => (
      <SceneArt
        scene="metro"
        speakers={people}
        speaking="mark"
        still={still}
        live={{
          playing: true,
          mouth: 'open',
          reading: 'hǎo',
          face: 'happy',
          closeUp: null,
          gesture: null,
        }}
      />
    );
    const { container, rerender } = render(scene(false));
    expect(container.querySelector('image')?.getAttribute('href')).toContain('scenes/metro.webp');
    expect(container.querySelectorAll('[data-mouth=open]')).toHaveLength(1);
    rerender(scene(true));
    expect(container.querySelectorAll('[data-mouth=closed]')).toHaveLength(2);
  });

  it('puts the close-up in a corner when someone stands in the middle', () => {
    const three = [...speakers, { id: 'c', name: 'C', zh: '丙', spot: 'middle' as const }];
    const { container } = render(
      <SceneArt
        scene="family"
        speakers={three}
        speaking="ming"
        live={{
          playing: true,
          mouth: 'open',
          face: 'neutral',
          gesture: null,
          closeUp: { prop: 'rice', word: '饭', reading: 'fàn', lang: 'zh-Hans' },
        }}
      />,
    );
    const place = container.querySelector('.scene-closeup')?.parentElement;
    expect(place?.getAttribute('transform')).toBe('translate(260 5)');
  });

  it('keeps still with reduced motion: no moving mouth', () => {
    const { container } = render(
      <SceneArt
        scene="park"
        speakers={speakers}
        speaking="ming"
        still
        live={{ playing: true, mouth: 'open', face: 'neutral', gesture: null, closeUp: null }}
      />,
    );
    expect(container.querySelector('svg')?.classList.contains('still')).toBe(true);
    expect(container.querySelector('svg')?.classList.contains('playing')).toBe(false);
    expect(container.querySelector('[data-mouth=open]')).toBeNull();
  });
});

describe('scene caption', () => {
  it('marks the syllable being said and colours what has been said', () => {
    render(
      <SceneCaption
        text="你好！"
        syllables={syllables}
        reached={2}
        current={1}
        toneColours
        readings
        lang="zh-Hans"
      />,
    );
    const now = document.querySelector('.cap-char.now');
    expect(now?.textContent).toBe('好hǎo');
    expect(now?.classList.contains('t3')).toBe(true);
    expect(document.querySelector('.cap-char.said')?.textContent).toBe('你nǐ');
    expect(screen.getByText('！').className).toBe('cap-mark');
  });

  it('leaves what is still to come uncoloured', () => {
    render(
      <SceneCaption
        text="你好"
        syllables={syllables}
        reached={0}
        current={-1}
        toneColours
        readings={false}
        lang="zh-Hans"
      />,
    );
    const chars = document.querySelectorAll('.cap-char.ahead');
    expect(chars).toHaveLength(2);
    expect(chars[0]?.className).not.toContain('t3');
  });
});

it('keeps recorded syllable boundaries aligned with the replay buttons', () => {
  for (const [file, marks] of Object.entries(onsets)) {
    const script = transcript[file];
    expect(script, file).toBeTruthy();
    expect(marks, file).toHaveLength(wordSlots(script ?? '').sounds.length);
    expect(
      marks.every((ms, i) => ms > (marks[i - 1] ?? -1)),
      file,
    ).toBe(true);
  }
});
it('keeps the consonant lead-in and the final release of a replay', () => {
  const samples = new Float32Array(1000);
  const range = { first: 1, last: 2, total: 3, starts: [50, 350, 600] };
  const excerpt = wordWindow(samples, 1000, range);
  expect(excerpt?.start).toBeLessThan(0.35);
  expect(excerpt?.end).toBeCloseTo(0.6);
  expect(wordWindow(samples, 1000, { ...range, last: 3 })?.end).toBe(1);
  expect(wordWindow(samples, 1000, { ...range, last: 4 })).toBeNull();
});

it('keeps solo recordings tied to the actor and exact tone in the line', () => {
  const lulu = actorTake('lu', '二', 'èr');
  const mo = actorTake('mo', '二', 'èr');
  expect(lulu).toMatch(/^solo-lu-/);
  expect(mo).toMatch(/^solo-mo-/);
  expect(actorTake('lu', '一', 'yì')).toBeUndefined();
  expect(actorTake(undefined, '二', 'èr')).toBeUndefined();
});
