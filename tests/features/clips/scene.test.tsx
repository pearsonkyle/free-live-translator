import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, useSettings } from '../../../src/app/settings';
import scenes from '../../../content/clips/scenes.json';
import { SCENES, sceneClipSchema } from '../../../src/content/clips';
import { SETS } from '../../../src/features/clips/scene/backdrops';
import { SceneArt } from '../../../src/features/clips/scene/SceneArt';
import { SceneCaption } from '../../../src/features/clips/scene/SceneCaption';
import {
  beatSyllable,
  lookOf,
  mouthAt,
  syllableAt,
} from '../../../src/features/clips/scene/timing';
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

  it('gives each speaker the same look every time, keeping what the clip asks for', () => {
    const picked = lookOf({ id: 'ming', look: undefined }, 0);
    expect(lookOf({ id: 'ming', look: undefined }, 0)).toEqual(picked);
    expect(picked.hair).not.toBe('cap');
    expect(lookOf({ id: 'ming', look: { hair: 'cap', age: 'child' } }, 0)).toMatchObject({
      hair: 'cap',
      age: 'child',
    });
    // Neighbours wear different colours.
    expect(lookOf({ id: 'a', look: undefined }, 0).top).not.toBe(
      lookOf({ id: 'a', look: undefined }, 1).top,
    );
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

  it('have a drawing for every place', () => {
    for (const scene of SCENES) {
      expect(SETS[scene]).toBeDefined();
    }
  });
});

describe('scene picture', () => {
  afterEach(() => {
    useSettings.getState().replace(DEFAULT_SETTINGS);
  });

  const speakers = [
    { id: 'a', name: 'A', zh: '甲', spot: 'left' as const },
    { id: 'b', name: 'B', zh: '乙', spot: 'right' as const },
  ];

  it('cuts in to the thing being talked about, with its word and reading', () => {
    const { container } = render(
      <SceneArt
        scene="cafe"
        speakers={speakers}
        speaking="a"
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
    expect(container.querySelectorAll('.scene-person.speaking')).toHaveLength(1);
    // The animated card must not carry the placing transform (CSS would replace it).
    expect(closeUp?.getAttribute('transform')).toBeNull();
    expect(closeUp?.parentElement?.getAttribute('transform')).toBe('translate(134 5)');
    // Blinking and the speaker's hop run only while the clip plays.
    expect(container.querySelector('svg')?.classList.contains('playing')).toBe(true);
    expect(container.querySelectorAll('.scene-blink')).toHaveLength(2);
  });

  it('animates just the speaking painted face and respects reduced motion', () => {
    const people = [
      { id: 'mark', spot: 'left' as const, name: 'Mark', zh: '马克' },
      { id: 'li', spot: 'right' as const, name: 'Li', zh: '小李' },
    ];
    const scene = (still: boolean) => (
      <SceneArt
        scene="metro"
        style="retro"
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
        speaking="a"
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

  it('smiles with closed eyes, and is not playing before Play', () => {
    const { container } = render(
      <SceneArt
        scene="home"
        speakers={speakers}
        speaking="a"
        live={{ playing: false, mouth: 'closed', face: 'happy', gesture: null, closeUp: null }}
      />,
    );
    expect(container.querySelector('svg')?.classList.contains('playing')).toBe(false);
    const speaker = container.querySelector('.scene-person.speaking');
    expect(speaker?.querySelectorAll('.scene-eye')).toHaveLength(0);
    expect(container.querySelectorAll('.scene-eye')).toHaveLength(2);
  });

  it('is drawn in retro style by default, in the style chosen in Settings, or as asked', () => {
    const picture = (): SVGSVGElement | null => document.querySelector('svg.scene-art');
    const { rerender } = render(<SceneArt scene="cafe" speakers={speakers} speaking={null} />);
    expect(picture()?.classList.contains('retro')).toBe(true);
    act(() => {
      useSettings.getState().update({ sceneStyle: 'storybook' });
    });
    expect(picture()?.classList.contains('flat')).toBe(false);
    expect(picture()?.classList.contains('storybook')).toBe(true);
    rerender(<SceneArt scene="cafe" speakers={speakers} speaking={null} style="flat" />);
    expect(picture()?.classList.contains('flat')).toBe(true);
  });

  it('keeps still with reduced motion: no moving mouth', () => {
    const { container } = render(
      <SceneArt
        scene="park"
        speakers={speakers}
        speaking="a"
        still
        live={{ playing: true, mouth: 'open', face: 'neutral', gesture: null, closeUp: null }}
      />,
    );
    expect(container.querySelector('svg')?.classList.contains('still')).toBe(true);
    expect(container.querySelector('svg')?.classList.contains('playing')).toBe(false);
    expect(container.querySelector('.scene-tongue')).toBeNull();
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
