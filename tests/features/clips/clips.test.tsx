import backstories from '../../../content/course/stories-cast.json';
import solos from '../../../content/clips/solos.json';
import readings from '../../../content/clips/readings.json';
import { speechChars } from '../../../src/engines/align/align';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { recordingFor } from '../../../src/features/clips/recordings';
import { speakerId } from '../../../src/features/clips/cast';
import userEvent from '@testing-library/user-event';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import scenes from '../../../content/clips/scenes.json';
import { useSettings } from '../../../src/app/settings';
import { SCENES, sceneClipSchema, type ClipLine } from '../../../src/content/clips';
import { XP } from '../../../src/engines/progress/streak';
import { ClipPlayer } from '../../../src/features/clips/ClipPlayer';
import {
  SERIES,
  seriesOf,
  findSceneClip,
  nextSceneClip,
  SCENE_CLIPS,
  scenesFor,
} from '../../../src/features/clips/clipData';
import {
  clipKey,
  focusSave,
  nextRate,
  type LinePlayer,
  type Rate,
} from '../../../src/features/clips/player';
import { SceneArt } from '../../../src/features/clips/scene/SceneArt';
import { renderApp } from '../../app/renderApp';
import { fixtureDictionary } from '../../engines/fixtures';
import { learningFixtures } from '../words/learningSetup';

const fixtures = learningFixtures();

interface Played {
  zh: string;
  index: number;
  rate: Rate;
  onEnd: () => void;
}

function fakePlayer(ready = true): { player: LinePlayer; played: Played[]; stop: () => void } {
  const played: Played[] = [];
  const stop = vi.fn();
  return {
    played,
    stop,
    player: {
      ready,
      play: (line, index, rate, onEnd) => {
        played.push({ zh: line.zh, index, rate, onEnd });
      },
      stop,
    },
  };
}

function office(): NonNullable<ReturnType<typeof findSceneClip>> {
  const clip = findSceneClip('office');
  if (!clip) {
    throw new Error('no office clip');
  }
  return clip;
}

function renderPlayer(player: LinePlayer): void {
  render(
    <MemoryRouter>
      <ClipPlayer clip={office()} player={player} stage={({ line }) => <p>stage {line?.zh}</p>} />
    </MemoryRouter>,
  );
}

describe('scene clips', () => {
  it('use every drawn place, in course order, each checked against the schema', () => {
    expect(new Set(SCENE_CLIPS.map((clip) => clip.scene))).toEqual(new Set(SCENES));
    expect(new Set(SCENE_CLIPS.map((clip) => clip.id)).size).toBe(SCENE_CLIPS.length);
    expect(SCENE_CLIPS.map((clip) => clip.id).slice(0, 2)).toEqual(['taxi', 'family']);
    expect(SCENE_CLIPS.filter((clip) => clip.lang === 'zh-Hans').map((clip) => clip.level)).toEqual(
      SCENE_CLIPS.filter((clip) => clip.lang === 'zh-Hans')
        .map((clip) => clip.level)
        .sort((a, b) => a - b),
    );
    expect(SCENE_CLIPS.at(-1)?.lang).toBe('zh-HK');
    const lastOffice = office().lines.at(-1);
    expect(lastOffice?.focus).toBe('工作');
    for (const clip of SCENE_CLIPS) {
      for (const line of clip.lines) {
        expect(clip.speakers.some((one) => one.id === line.speaker)).toBe(true);
        if (line.focus) {
          expect(line.zh).toContain(line.focus);
        }
      }
    }
  });

  it('turn away unknown speakers and focus words missing from their line', () => {
    const base = scenes.clips[0];
    const firstLine = base?.lines[0];
    if (!base || !firstLine) {
      throw new Error('no scenes');
    }
    expect(sceneClipSchema.safeParse(base).success).toBe(true);
    const stranger = { ...base, lines: [{ ...firstLine, speaker: 'nobody' }, ...base.lines] };
    expect(sceneClipSchema.safeParse(stranger).success).toBe(false);
    const lost = { ...base, lines: [{ ...firstLine, focus: '飞机' }, ...base.lines] };
    expect(sceneClipSchema.safeParse(lost).success).toBe(false);
  });

  it('are found by id, follow on in the same language and follow the track', () => {
    expect(findSceneClip('office')?.source).toMatchObject({ kind: 'scene', scene: 'office' });
    expect(findSceneClip('nothing')).toBeNull();
    const mandarin = SCENE_CLIPS.filter((clip) => clip.lang === 'zh-Hans');
    expect(nextSceneClip(mandarin[0]?.id ?? '')?.id).toBe(mandarin[1]?.id);
    expect(nextSceneClip(mandarin.at(-1)?.id ?? '')).toBeNull();
    expect(scenesFor('mandarin').every((clip) => clip.lang === 'zh-Hans')).toBe(true);
    expect(scenesFor('cantonese').map((clip) => clip.id)).toEqual([
      'dimsum',
      'orbit-hk',
      'river-hk',
      'echo-hk',
    ]);
    expect(scenesFor('both')).toHaveLength(SCENE_CLIPS.length);
  });

  it('are drawn with the speaker of the line marked', () => {
    const clip = office();
    const source = clip.source;
    if (source.kind !== 'scene') {
      throw new Error('not a scene');
    }
    const { container } = render(
      <SceneArt
        scene={source.scene}
        speakers={source.speakers}
        speaking="wang"
        label="At work: Xiao Wang is speaking"
      />,
    );
    expect(screen.getByRole('img', { name: 'At work: Xiao Wang is speaking' })).toBeTruthy();
    expect(container.querySelectorAll('.cel-actor')).toHaveLength(2);
    expect(container.querySelectorAll('.cel-actor.talking')).toHaveLength(1);
  });

  it('gives every bundled speaker a painted layer and animates one voice at a time', () => {
    for (const clip of SCENE_CLIPS) {
      const { container, unmount } = render(
        <SceneArt
          episode={clip.id}
          math={clip.lines.at(-1)?.math}
          scene={clip.scene}
          speakers={clip.speakers}
          speaking={clip.speakers[0]?.id ?? null}
          live={{ mouth: 'open', playing: true, gesture: 'nod', face: 'happy', closeUp: null }}
        />,
      );
      if (clip.lines.at(-1)?.math) {
        expect(container.querySelectorAll('.recap-frame')).toHaveLength(4);
        unmount();
        continue;
      }
      expect(container.querySelectorAll('.cel-actor'), clip.id).toHaveLength(clip.speakers.length);
      expect(container.querySelectorAll('[data-mouth=open]'), clip.id).toHaveLength(1);
      unmount();
    }
  });
  it('changes the speaking expression without moving the face or opening the listener’s mouth', () => {
    const source = office().source;
    if (source.kind !== 'scene') throw new Error('Expected a scene');
    const pose = (face: 'neutral' | 'happy' | 'sad') => (
      <SceneArt
        scene={source.scene}
        speakers={source.speakers}
        speaking="wang"
        live={{ mouth: 'open', playing: true, gesture: null, face, closeUp: null }}
      />
    );
    const { container, rerender } = render(pose('neutral'));
    const outlines = new Set<string>();
    const anchors = new Set<string | null>();
    for (const face of ['neutral', 'sad', 'happy'] as const) {
      rerender(pose(face));
      const mouth = container.querySelector('.talking [data-mouth=open]');
      expect(mouth).toBeTruthy();
      if (mouth) {
        outlines.add(mouth.innerHTML);
        anchors.add(mouth.getAttribute('transform'));
      }
      expect(container.querySelectorAll('[data-mouth=open]')).toHaveLength(1);
    }
    expect(outlines.size).toBe(3);
    expect(anchors.size).toBe(1);
  });
  it('are only decoration without a label', () => {
    const { container } = render(<SceneArt scene="taxi" speakers={[]} speaking={null} />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.queryByRole('img')).toBeNull();
  });
});

describe('player helpers', () => {
  it('step the speed down and back to normal', () => {
    expect(nextRate(1)).toBe(0.75);
    expect(nextRate(0.75)).toBe(0.5);
    expect(nextRate(0.5)).toBe(1);
  });

  it('leave keys to fields, dialogs and focused buttons', () => {
    const plain = { altKey: false, ctrlKey: false, metaKey: false };
    const body = document.body;
    const input = document.createElement('input');
    const button = document.createElement('button');
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    const inDialog = document.createElement('span');
    dialog.append(inDialog);
    expect(clipKey({ ...plain, key: ' ', target: body })).toBe('toggle');
    expect(clipKey({ ...plain, key: 'ArrowRight', target: body })).toBe('next');
    expect(clipKey({ ...plain, key: 'L', target: body })).toBe('loop');
    expect(clipKey({ ...plain, key: 's', target: body })).toBe('slow');
    expect(clipKey({ ...plain, key: 't', target: body })).toBe('translation');
    expect(clipKey({ ...plain, key: 'x', target: body })).toBeNull();
    expect(clipKey({ ...plain, key: 'ArrowLeft', target: input })).toBeNull();
    expect(clipKey({ ...plain, key: 'ArrowLeft', target: inDialog })).toBeNull();
    expect(clipKey({ ...plain, key: ' ', target: button })).toBeNull();
    expect(clipKey({ ...plain, key: 'ArrowLeft', target: button })).toBe('previous');
    expect(clipKey({ ...plain, ctrlKey: true, key: 's', target: body })).toBeNull();
  });

  it('save a word with its reading, line and time', () => {
    const line: ClipLine = { zh: '我们工作吧', en: "Let's work", start: 12.5 };
    expect(
      focusSave('file:abc:1', line, '工作', fixtureDictionary(), 'pinyin', 'zh-Hans'),
    ).toMatchObject({
      word: '工作',
      romanisation: 'gōng zuò',
      lang: 'zh-Hans',
      sentence: '我们工作吧',
      translation: "Let's work",
      source: 'clip:file:abc:1',
      time: 12.5,
    });
    expect(
      focusSave('x', line, '工作', fixtureDictionary(), 'jyutping', 'zh-HK').romanisation,
    ).toBe('gung1 zok3');
  });
});

describe('the clip player', () => {
  it('seeks from the strip, preserves pause and ignores the displaced line ending', () => {
    const { player, played } = fakePlayer();
    renderPlayer(player);
    const jump = (line: number) =>
      screen.getByRole('button', { name: 'Line ' + String(line) + ' of 7' });
    fireEvent.click(jump(4));
    expect(jump(4).getAttribute('aria-current')).toBe('step');
    expect(played).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    fireEvent.click(jump(2));
    fireEvent.click(jump(2));
    act(() => {
      played[0]?.onEnd();
      played[1]?.onEnd();
    });
    expect(played.map(({ index }) => index)).toEqual([3, 1, 1]);
    act(() => {
      played[2]?.onEnd();
    });
    expect(jump(3).getAttribute('aria-current')).toBe('step');
  });

  it('starts paused and plays line after line', async () => {
    const { player, played } = fakePlayer();
    renderPlayer(player);
    expect(await screen.findByText('Line 1 of 7', { selector: '.mono-label' })).toBeTruthy();
    expect(screen.getByText('stage 小王，早！今天忙吗？')).toBeTruthy();
    expect(played).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(played.map((one) => one.index)).toEqual([0]);
    act(() => {
      played[0]?.onEnd();
    });
    expect(screen.getByText('Line 2 of 7', { selector: '.mono-label' })).toBeTruthy();
    expect(played.map((one) => one.index)).toEqual([0, 1]);

    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });

  it('restarts after the last line but preserves position on a pause or a manual seek', () => {
    const { player, played } = fakePlayer();
    renderPlayer(player);
    const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    click('Play');
    for (let i = 0; i < 6; i++)
      act(() => {
        played.at(-1)?.onEnd();
      });
    click('Pause');
    click('Play');
    expect(played.at(-1)?.index).toBe(6);
    act(() => {
      played.at(-1)?.onEnd();
    });
    click('Replay line');
    expect(played.at(-1)?.index).toBe(6);
    act(() => {
      played.at(-1)?.onEnd();
    });
    click('Play');
    expect(played.at(-1)?.index).toBe(0);
    act(() => {
      played.at(-1)?.onEnd();
    });
    click('Start over');
    expect(played.at(-1)?.index).toBe(0);
    for (let i = 0; i < 7; i++)
      act(() => {
        played.at(-1)?.onEnd();
      });
    click('Play');
    expect(played.at(-1)?.index).toBe(0);
  });

  it('slows down, loops a line and replays it once', () => {
    const { player, played } = fakePlayer();
    renderPlayer(player);
    fireEvent.click(screen.getByRole('button', { name: 'Speed 1×' }));
    fireEvent.click(screen.getByRole('button', { name: 'Loop line' }));
    expect(screen.getByRole('button', { name: 'Loop line' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(played.at(-1)).toMatchObject({ index: 0, rate: 0.75 });
    act(() => {
      played.at(-1)?.onEnd();
    });
    expect(played.map((one) => one.index)).toEqual([0, 0]);

    fireEvent.click(screen.getByRole('button', { name: 'Loop line' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replay line' }));
    expect(played.at(-1)?.index).toBe(0);
    act(() => {
      played.at(-1)?.onEnd();
    });
    // Replay plays the one line, then stops.
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(screen.getByText('Line 1 of 7', { selector: '.mono-label' })).toBeTruthy();
  });

  it('moves by keys and buttons, lists the lines and hides the translation', () => {
    const { player, played } = fakePlayer();
    renderPlayer(player);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByText('Line 2 of 7', { selector: '.mono-label' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next line' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous line' }));
    expect(screen.getByText('Line 2 of 7', { selector: '.mono-label' })).toBeTruthy();
    expect(
      screen.getByText('Very busy. I have a meeting today.', { selector: '.scene-english' }),
    ).toBeTruthy();

    fireEvent.keyDown(window, { key: 't' });
    expect(screen.queryByText('Very busy. I have a meeting today.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show translation' }));
    expect(
      screen.getByText('Very busy. I have a meeting today.', { selector: '.scene-english' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Lines' }));
    const list = screen.getByRole('list', { name: '' });
    expect(within(list).getAllByRole('button')).toHaveLength(7);
    fireEvent.click(within(list).getByRole('button', { name: /十点，在办公室。/ }));
    expect(screen.getByText('Line 4 of 7', { selector: '.mono-label' })).toBeTruthy();

    fireEvent.keyDown(window, { key: ' ' });
    expect(played.at(-1)?.index).toBe(3);
  });

  it('previews a word by hover or focus and suppresses hints during listening practice', async () => {
    const { player } = fakePlayer();
    const clip = findSceneClip('orbit-01');
    if (!clip) throw new Error('missing chapter');
    render(
      <MemoryRouter>
        <ClipPlayer clip={clip} player={player} stage={() => null} />
      </MemoryRouter>,
    );
    const word = await screen.findByRole('button', { name: /^家/ });
    fireEvent.mouseEnter(word);
    expect(screen.getByText(/measure word for shops/)).toBeTruthy();
    fireEvent.mouseLeave(word);
    expect(screen.queryByText(/measure word for shops/)).toBeNull();
    fireEvent.focus(word);
    expect(screen.getByText(/measure word for shops/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide translation' }));
    fireEvent.mouseEnter(word);
    expect(screen.queryByText(/measure word for shops/)).toBeNull();
  });

  it('saves the word of a line with where it came from', async () => {
    const { player } = fakePlayer();
    renderPlayer(player);
    fireEvent.click(await screen.findByRole('button', { name: 'Save 忙' }));
    await waitFor(async () => {
      const row = await fixtures.database.words.get('忙');
      expect(row).toMatchObject({
        source: 'clip:office',
        sentence: '小王，早！今天忙吗？',
        status: 'inbox',
      });
    });
    const saved = await screen.findByRole('button', { name: '忙 saved' });
    expect(saved.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(saved);
    await waitFor(async () => {
      expect((await fixtures.database.words.get('忙'))?.status).toBe('dismissed');
    });
  });

  it('counts the clip once every line has been seen', async () => {
    const { player } = fakePlayer();
    renderPlayer(player);
    for (let i = 0; i < 6; i++) {
      expect(screen.queryByText('Clip finished.')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Next line' }));
    }
    expect(await screen.findByText('Clip finished.')).toBeTruthy();
    await waitFor(async () => {
      expect((await fixtures.database.progress.get('clip:office'))?.status).toBe('done');
    });
    const days = await fixtures.database.stats.toArray();
    expect(days[0]?.xp).toBe(XP.clip);
    expect(await screen.findByText(`+${String(XP.clip)} XP`)).toBeTruthy();
  });

  it('cannot play without a voice, but still steps through the lines', () => {
    const { player } = fakePlayer(false);
    renderPlayer(player);
    expect(screen.getByRole('button', { name: 'Play' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Replay line' })).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('button', { name: 'Next line' }));
    expect(screen.getByText('Line 2 of 7', { selector: '.mono-label' })).toBeTruthy();
  });
});

describe('the clip pages', () => {
  it('keeps rapidly typed letters and finds accented titles after clearing the cast filter', async () => {
    const user = userEvent.setup({ delay: null });
    renderApp('/clips?language=both&cast=li');
    const box = await screen.findByRole('searchbox');
    await user.clear(box);
    await user.type(box, 'cafe');
    expect(box).toHaveValue('cafe');
    expect(await screen.findByRole('link', { name: /At the café/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /In a taxi/ })).toBeNull();
  });
  it('list the scenes of the learner’s track', async () => {
    renderApp('/clips');
    expect(await screen.findByRole('heading', { name: 'Clips', level: 1 })).toBeTruthy();
    const links = await screen.findAllByRole('link', { name: /lines/ });
    expect(links).toHaveLength(scenesFor('mandarin').length);
    expect(screen.queryByText(/Dim sum/)).toBeNull();

    act(() => {
      useSettings.getState().update({ track: 'cantonese' });
    });
    expect(await screen.findByRole('link', { name: /飲茶/ })).toBeTruthy();
  });

  it('can play the bundled cast before downloading a TTS voice', async () => {
    renderApp('/clips/office');
    expect(await screen.findByRole('img', { name: 'At work: The boss is speaking' })).toBeTruthy();
    expect(screen.queryByText(/no voice for this language/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
    expect(screen.getAllByText('老板 · The boss')).toHaveLength(2);
    expect(screen.getByRole('link', { name: '老板 · The boss' })).toHaveAttribute(
      'href',
      expect.stringContaining('cast=boss'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next line' }));
    expect(screen.getByRole('img', { name: 'At work: Xiao Wang is speaking' })).toBeTruthy();
  });

  it('say when there is no such clip', async () => {
    renderApp('/clips/nowhere');
    expect(await screen.findByRole('heading', { name: 'There is no clip here.' })).toBeTruthy();
  });
});

it('keeps distinct voice identities and complete story tracks', () => {
  const actors = new Set(SCENE_CLIPS.flatMap((c) => c.speakers.map((s) => s.id)));
  const voices = Array.from(actors, speakerId);
  expect(voices).not.toContain(undefined);
  expect(new Set(voices).size).toBe(actors.size);
  for (const series of SERIES) {
    const chapters = SCENE_CLIPS.filter((c) => seriesOf(c.id) === series);
    if (series.id === 'count') {
      expect(chapters).toHaveLength(13);
      for (const chapter of chapters) {
        if (chapter.id >= 'count-02' && chapter.id <= 'count-06')
          expect(existsSync(resolve('public/scenes', chapter.id + '.webp'))).toBe(true);
        expect(new Set(chapter.lines.map((l) => l.math?.panel))).toEqual(new Set([1, 2, 3, 4]));
        expect(chapter.lines.at(-1)?.math?.quiz).toBeDefined();
        const shots = chapter.lines.flatMap((line) => (line.math?.shot ? [line.math.shot] : []));
        expect(shots.length, chapter.id).toBeGreaterThan(0);
        for (const shot of shots)
          expect(existsSync(resolve('public/scenes', 'mo-' + shot + '.webp')), shot).toBe(true);
        expect(chapter.lines.some((line) => !line.math?.shot && !line.math?.quiz)).toBe(true);
      }
      expect(nextSceneClip('count-13')).toBeNull();
      continue;
    }
    expect(chapters.filter((c) => c.lang === 'zh-Hans')).toHaveLength(15);
    expect(chapters.filter((c) => c.lang === 'zh-HK')).toHaveLength(1);
    for (const chapter of chapters) {
      expect(chapter.lines.length).toBeGreaterThanOrEqual(10);
      expect(chapter.lines.some((l) => l.wide && l.cutaway)).toBe(false);
      const wide = chapter.lines.flatMap((l) => (l.wide ? [l.wide] : []));
      expect(wide).toHaveLength(1);
      for (const id of wide)
        expect(existsSync(resolve('public/scenes', 'wide-' + id + '.webp'))).toBe(true);
      const shots = chapter.lines.flatMap((l) => (l.cutaway ? [l.cutaway] : []));
      expect(shots).toHaveLength(1);
      for (const id of shots)
        expect(existsSync(resolve('public/scenes', 'detail-' + id + '.webp'))).toBe(true);
    }
    const finale = nextSceneClip(series.id + '-14');
    expect(finale?.lines.length).toBeGreaterThanOrEqual(30);
    expect(new Set(finale?.lines.flatMap((l) => (l.frame ? [l.frame] : [])))).toEqual(
      new Set([1, 2, 3, 4]),
    );
    expect(existsSync(resolve('public/scenes', series.id + '-15.webp'))).toBe(true);
    expect(nextSceneClip(series.id + '-15')).toBeNull();
  }
});

it('has both offline tracks for every cast line and never plays a stale script', () => {
  for (const clip of SCENE_CLIPS)
    for (const line of clip.lines) {
      for (const lang of ['en', clip.lang === 'zh-HK' ? 'cantonese' : 'mandarin'] as const) {
        const file = recordingFor(line, lang);
        if (!file) throw new Error('Missing ' + lang + ' recording in ' + clip.id + ': ' + line.zh);
        expect(existsSync(resolve('public/scenes/audio', file + '.mp3'))).toBe(true);
        expect(recordingFor({ ...line, zh: 'changed', en: 'changed' }, lang)).toBeUndefined();
      }
    }
});
it('reveals answers and calculation steps at the matching point in the lesson', () => {
  function board(episode: string, index: number) {
    const clip = SCENE_CLIPS.find((c) => c.id === episode);
    const line = clip?.lines[index];
    if (!clip || !line?.math) throw new Error('Missing board cue');
    const { container, unmount } = render(
      <SceneArt
        episode={episode}
        scene={clip.scene}
        speakers={clip.speakers}
        speaking={line.speaker}
        math={line.math}
      />,
    );
    const text = Array.from(container.querySelectorAll('text'), (node) => node.textContent);
    unmount();
    return text;
  }
  expect(board('count-09', 6)).toContain('几圈？');
  expect(board('count-09', 7)).toContain('两圈');
  expect(board('count-09', 8)).toContain('三天一圈');
  expect(board('count-11', 8).filter((t) => t === '− 2')).toHaveLength(1);
  expect(board('count-11', 9).filter((t) => t === '− 2')).toHaveLength(2);
  expect(board('count-11', 11)).not.toContain('+ 2 = 7');
  expect(board('count-13', 5).filter((t) => t === '?')).toHaveLength(2);
  expect(board('count-13', 8).filter((t) => t === '?')).toHaveLength(1);
  expect(board('count-13', 9)).not.toContain('?');
});

it('animates the current maths speaker and bundles every counting sound', () => {
  const episode = SCENE_CLIPS.find((c) => c.id === 'count-07');
  if (!episode) throw new Error('Missing classroom lesson');
  const stage = (speaking: string) => (
    <SceneArt
      episode={episode.id}
      math={episode.lines[0]?.math}
      scene={episode.scene}
      speakers={episode.speakers}
      speaking={speaking}
      live={{ mouth: 'open', playing: true, gesture: null, face: 'happy', closeUp: null }}
    />
  );
  const { container, rerender } = render(stage('mo'));
  expect(container.querySelectorAll('[data-mouth=open]')).toHaveLength(1);
  rerender(stage('lu'));
  expect(container.querySelectorAll('[data-speaker=lu] [data-mouth=open]')).toHaveLength(1);
  for (let i = 0; i <= 10; i++)
    expect(existsSync(resolve('public/scenes/audio', 'digit-' + String(i) + '.mp3'))).toBe(true);
});

it('matches pronunciation buttons to every Chinese syllable in the recorded dialogue', () => {
  const tracks: Record<string, string> = readings;
  for (const clip of SCENE_CLIPS)
    for (const line of clip.lines) {
      const id = recordingFor(line, clip.lang === 'zh-HK' ? 'cantonese' : 'mandarin');
      expect(tracks[id ?? '']?.split(/[ |]/), id).toHaveLength(speechChars(line.zh).length);
    }
});
it('starts maths more slowly with replayable pinyin in both places and English only on the card', async () => {
  renderApp('/clips/count-07');
  expect(await screen.findByRole('button', { name: 'Speed 0.85×' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: /Replay word · 上课/ })).toHaveLength(2);
  expect(screen.getByText(/Class is starting!/).closest('.clip-card')).toBeTruthy();
});
it('checks the arithmetic without advancing the story', async () => {
  renderApp('/clips/count-01');
  const next = await screen.findByRole('button', { name: 'Next line' });
  for (let i = 0; i < 9; i++) fireEvent.click(next);
  fireEvent.click(screen.getByRole('button', { name: '4' }));
  expect(screen.getByText('Try again')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '5' }));
  expect(screen.getByText('3 + 2 = 5', { selector: '.number-equation' })).toBeTruthy();
  expect(next).toBeDisabled();
});

it('saves the same contextual pronunciation and short meaning shown in a story', () => {
  const clip = SCENE_CLIPS.find((item) => item.id === 'river-04');
  const line = clip?.lines[0];
  if (!clip || !line?.focus) throw new Error('Missing kite line');
  expect(focusSave(clip.id, line, line.focus, null, 'pinyin', 'zh-Hans')).toMatchObject({
    word: '风筝',
    romanisation: 'fēng zheng',
    gloss: 'kite',
  });
});

it('keeps every cast story connected to its actor, cover, both voice tracks and episode', () => {
  const ids = new Set(SCENE_CLIPS.flatMap((c) => c.speakers.map((p) => p.id)));
  expect(backstories.stories.map((s) => s.character.id).sort()).toEqual([...ids].sort());
  for (const { id, character, lines } of backstories.stories) {
    expect(id).toBe('lore-' + character.id);
    expect(speakerId(character.id)).toBeDefined();
    const episode = SCENE_CLIPS.find((c) => c.id === character.clip);
    expect(episode?.speakers.find((p) => p.id === character.id)).toMatchObject({
      name: character.name,
      zh: character.zh,
    });
    expect(existsSync(resolve('public/scenes', 'story-' + id + '.webp')), id).toBe(true);
    for (const [i, line] of lines.entries()) {
      expect(line.alternate.trim()).not.toBe('');
      for (const prefix of ['', 'hk-']) {
        const file = prefix + id + '-' + String(i) + '.mp3';
        expect(existsSync(resolve('public/scenes/audio', file)), file).toBe(true);
      }
    }
  }
  for (const [id, words] of Object.entries(solos)) {
    expect(ids.has(id)).toBe(true);
    for (const file of Object.values(words)) {
      expect(file.startsWith('solo-' + id + '-'), file).toBe(true);
      expect(existsSync(resolve('public/scenes/audio', file + '.mp3')), file).toBe(true);
    }
  }
});

// Role labels change with the setting and Cantonese uses familiar forms of address.
it('uses the same bilingual identity outside documented local forms of address', () => {
  const aliases: Record<string, string> = {
    'dimsum/ming': 'Ah Ming · 阿明',
    'dimsum/waiter': 'Waiter · 伙記',
    'train/driver': 'Driver · 司机',
    'morning/mum': 'Mum · 妈妈',
    'visit/mum': 'Mum · 妈妈',
    'late/boss': 'Manager · 经理',
  };
  const names = new Map(
    backstories.stories.map(({ character }) => [
      character.id,
      character.name + ' · ' + character.zh,
    ]),
  );
  for (const clip of SCENE_CLIPS)
    for (const actor of clip.speakers) {
      const key = clip.id + '/' + actor.id;
      expect(actor.name + ' · ' + actor.zh, key).toBe(aliases[key] ?? names.get(actor.id));
    }
});
