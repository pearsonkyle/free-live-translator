import { describe, expect, it } from 'vitest';
import {
  envelope,
  estimatedDuration,
  evenSpans,
  spansFromEnvelope,
  syllableSpans,
} from '../../src/engines/lipsync/timing';
import { buildTrack, bump, SILENT_TRACK } from '../../src/engines/lipsync/track';
import {
  lineShapes,
  MOUTH_MORPHS,
  mouthPicture,
  syllableShape,
  UNKNOWN_SHAPE,
} from '../../src/engines/lipsync/visemes';
import { Performer, seededRandom } from '../../src/engines/performance/performer';

const PINYIN = (
  'a o e ai ei ao ou an en ang eng er ' +
  'ba pa ma fa da ta na la ga ka ha ' +
  'bo po mo fo de te ne le ge ke he ' +
  'ji qi xi ju qu xu jia qie xiao jiu qian xin jiang qing xiong ' +
  'zhi chi shi ri zi ci si zha che shuo rou zao cai suan ' +
  'gong kuai huang gua kun hui ' +
  'yi ya ye yao you yan yin yang ying yong yu yue yuan yun ' +
  'wu wa wo wai wei wan wen wang weng ' +
  'nü lü nüe lüe dui tun lun zhun chuang shui rui'
).split(' ');

const JYUTPING = (
  'aa1 aai3 aau3 aam1 aan1 aang1 aap3 aat3 aak3 ' +
  'ba1 pa3 maa5 fan1 dei6 tin1 nei5 lou5 gong2 kau3 ngo5 hai6 gwong2 kwai4 wan4 ' +
  'zau2 cin2 sik6 jat1 jyu4 jyun4 jyut6 ' +
  'e1 ei2 eng1 ek6 i1 iu1 im1 in1 ing1 ip3 it3 ik1 ' +
  'o1 oi3 ou1 on1 ong1 ot3 ok3 u2 ui2 un2 ung1 ut3 uk1 ' +
  'hoeng1 coek3 seoi2 ceon1 ceot1 m4 ng5'
).split(' ');

describe('syllable shapes', () => {
  it('reads every pinyin initial and final', () => {
    for (const syllable of PINYIN) {
      const shape = syllableShape(`${syllable}1`, 'pinyin');
      expect(shape, syllable).not.toBeNull();
    }
  });

  it('reads every Jyutping initial and final', () => {
    for (const syllable of JYUTPING) {
      expect(syllableShape(syllable, 'jyutping'), syllable).not.toBeNull();
    }
  });

  it('maps consonants and vowels to the GNM visemes', () => {
    expect(syllableShape('mā', 'pinyin')).toMatchObject({
      onset: 'MBP',
      nucleus: 'AA',
      coda: null,
    });
    expect(syllableShape('fù', 'pinyin')).toMatchObject({ onset: 'FV', nucleus: 'OO' });
    expect(syllableShape('shì', 'pinyin')).toMatchObject({ onset: 'CHSH', nucleus: 'IH' });
    expect(syllableShape('xī', 'pinyin')).toMatchObject({ onset: 'CHSH', nucleus: 'EE' });
    expect(syllableShape('wǒ', 'pinyin')).toMatchObject({ onset: 'WQ', nucleus: 'OH' });
    expect(syllableShape('gōng', 'pinyin')).toMatchObject({
      onset: 'KG',
      nucleus: 'OH',
      coda: 'KG',
    });
    expect(syllableShape('dian3', 'pinyin')).toMatchObject({
      onset: 'TDN',
      nucleus: 'AA',
      coda: 'TDN',
    });
    const lu = syllableShape('lǜ', 'pinyin');
    expect(lu).toMatchObject({ onset: 'L', nucleus: 'EE' });
    expect(lu?.round).toBeGreaterThanOrEqual(0.6);
    expect(syllableShape('sam1', 'jyutping')).toMatchObject({
      onset: 'SZ',
      nucleus: 'AH',
      coda: 'MBP',
    });
    expect(syllableShape('m4', 'jyutping')).toMatchObject({ onset: 'MBP', coda: 'MBP' });
    expect(syllableShape('hoeng1', 'jyutping')).toMatchObject({
      onset: 'KG',
      nucleus: 'EH',
      coda: 'KG',
    });
    expect(syllableShape('？', 'pinyin')).toBeNull();
    expect(syllableShape('ma7', 'jyutping')).toBeNull();
  });

  it('gives unknown characters a neutral shape', () => {
    expect(lineShapes(['ni3', null], 'pinyin')[1]).toBe(UNKNOWN_SHAPE);
  });
});

/** Speech-like test audio: loud tone bursts with quiet (not silent) gaps. */
function bursts(count: number, sampleRate = 16000) {
  const burst = 0.18;
  const gap = 0.06;
  const lead = 0.1;
  const starts: number[] = [];
  const total = lead * 2 + count * burst + (count - 1) * gap;
  const samples = new Float32Array(Math.round(total * sampleRate));
  const random = seededRandom(count);
  for (let i = 0; i < count; i++) {
    const start = lead + i * (burst + gap);
    starts.push(start);
    const amplitude = 0.3 + random() * 0.5;
    for (
      let n = Math.round(start * sampleRate);
      n < Math.round((start + burst) * sampleRate);
      n++
    ) {
      samples[n] = amplitude * Math.sin((2 * Math.PI * 180 * n) / sampleRate);
    }
  }
  // A little room noise everywhere, so the gaps are dips, not silence.
  for (let n = 0; n < samples.length; n++) {
    samples[n] = (samples[n] ?? 0) + (random() - 0.5) * 0.01;
  }
  return { samples, sampleRate, starts };
}

describe('syllable timing', () => {
  it('finds N syllable onsets in N bursts, each within 30 ms', () => {
    for (let count = 1; count <= 7; count++) {
      const { samples, sampleRate, starts } = bursts(count);
      const spans = syllableSpans(samples, sampleRate, count);
      expect(spans).toHaveLength(count);
      spans.forEach((span, i) => {
        expect(
          Math.abs(span.start - (starts[i] ?? 0)),
          `count ${String(count)}, syllable ${String(i)}`,
        ).toBeLessThan(0.03);
        expect(span.end).toBeGreaterThan(span.start);
      });
    }
  });

  it('splits smooth speech evenly when there are fewer dips than syllables', () => {
    const { samples, sampleRate } = bursts(2);
    const spans = syllableSpans(samples, sampleRate, 5);
    expect(spans).toHaveLength(5);
    for (let i = 1; i < spans.length; i++) {
      expect(spans[i]?.start).toBeGreaterThanOrEqual(spans[i - 1]?.start ?? 0);
    }
  });

  it('handles silence, nothing to say and system voices', () => {
    const silent = envelope(new Float32Array(1600), 16000);
    expect(spansFromEnvelope(silent, 3)).toHaveLength(3);
    expect(spansFromEnvelope(silent, 0)).toEqual([]);
    expect(evenSpans(4, 0, 1)[3]).toEqual({ start: 0.75, end: 1 });
    expect(estimatedDuration(5, 1)).toBeCloseTo(1.1);
    expect(estimatedDuration(5, 0.5)).toBeCloseTo(2.2);
  });
});

describe('mouth track', () => {
  it('eases in and out', () => {
    expect(bump(0, 1, 2, 3, 4)).toBe(0);
    expect(bump(2.5, 1, 2, 3, 4)).toBe(1);
    expect(bump(1.5, 1, 2, 3, 4)).toBeCloseTo(0.5);
    expect(bump(5, 1, 2, 3, 4)).toBe(0);
  });

  it('closes the lips for b, p and m, and opens the jaw on the vowel', () => {
    const shapes = lineShapes(['ma1', 'ma1'], 'pinyin');
    const spans = [
      { start: 0, end: 0.25 },
      { start: 0.25, end: 0.5 },
    ];
    const track = buildTrack(shapes, spans);
    for (const span of spans) {
      const closed = track.weightsAt(span.start + 0.02);
      expect(closed['viseme_MBP']).toBeGreaterThanOrEqual(0.9);
      expect(closed['jawOpen']).toBeLessThan(0.1);
      const open = track.weightsAt(span.start + 0.17);
      expect(open['vowel_AA']).toBeGreaterThan(0.8);
      expect(open['jawOpen']).toBeGreaterThan(0.5);
    }
    expect(track.duration).toBeGreaterThanOrEqual(0.5);
  });

  it('keeps every weight between 0 and 1', () => {
    const sounds = 'wo3 xiang3 he1 ka1 fei1 bu4 yao4 tang2'.split(' ');
    const shapes = lineShapes(sounds, 'pinyin');
    const spans = evenSpans(sounds.length, 0, 1.8);
    const { samples, sampleRate } = bursts(sounds.length);
    const track = buildTrack(shapes, spans, envelope(samples, sampleRate));
    for (let t = -0.1; t < 2; t += 0.005) {
      const weights = track.weightsAt(t);
      for (const morph of MOUTH_MORPHS) {
        const value = weights[morph] ?? -1;
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
    expect(SILENT_TRACK.weightsAt(1)['jawOpen']).toBe(0);
  });

  it('picks the 2D mouth', () => {
    const track = buildTrack(lineShapes(['ma1', 'wu3'], 'pinyin'), evenSpans(2, 0, 0.6));
    expect(mouthPicture(track.weightsAt(0.01))).toBe('closed');
    expect(mouthPicture(track.weightsAt(0.2))).toBe('open');
    expect(mouthPicture(track.weightsAt(0.5))).toBe('round');
    expect(mouthPicture(SILENT_TRACK.weightsAt(0))).toBe('rest');
    expect(mouthPicture({ viseme_FV: 1 })).toBe('teeth');
    expect(mouthPicture({ jawOpen: 0.2 })).toBe('wide');
  });
});

describe('performer', () => {
  it('moves the same way for the same seed', () => {
    const a = new Performer(7);
    const b = new Performer(7);
    for (const t of [0.5, 3.2, 9.9]) {
      expect(a.frame(t, { mood: 'idle', moodSince: 0, reduceMotion: false })).toEqual(
        b.frame(t, { mood: 'idle', moodSince: 0, reduceMotion: false }),
      );
    }
  });

  it('blinks every 2 to 6 seconds', () => {
    const performer = new Performer(3);
    const starts: number[] = [];
    let t = 0;
    while (t < 60) {
      t = performer.nextBlinkAfter(t);
      starts.push(t);
    }
    for (let i = 1; i < starts.length; i++) {
      const gap = (starts[i] ?? 0) - (starts[i - 1] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(2);
      expect(gap).toBeLessThanOrEqual(6);
    }
    const first = starts[0] ?? 0;
    expect(performer.blinkAt(first + 0.07)).toBeGreaterThan(0.9);
    expect(performer.blinkAt(first + 0.5)).toBe(0);
  });

  it('smiles for a good answer, then settles', () => {
    const performer = new Performer(1);
    const options = { mood: 'happy' as const, moodSince: 10, reduceMotion: false };
    expect(performer.frame(10.6, options).weights['smile']).toBeGreaterThan(0.5);
    expect(performer.frame(14, options).weights['smile']).toBe(0);
    const hmm = performer.frame(10.6, { ...options, mood: 'hmm' });
    expect(hmm.weights['browConcern']).toBeGreaterThan(0.4);
    expect(hmm.weights['concernMouth']).toBeGreaterThan(0);
    expect(
      performer.frame(10.6, { ...options, mood: 'hmm', speaking: true }).weights['concernMouth'],
    ).toBe(0);
  });

  it('keeps only blinks with reduce motion', () => {
    const performer = new Performer(5);
    const frame = performer.frame(4.4, { mood: 'happy', moodSince: 4, reduceMotion: true });
    expect(frame.head).toEqual({ pitch: 0, yaw: 0, roll: 0 });
    for (const [morph, value] of Object.entries(frame.weights)) {
      if (!morph.startsWith('blink')) {
        expect(value, morph).toBe(0);
      }
    }
  });

  it('nods while listening', () => {
    const performer = new Performer(2);
    const options = { mood: 'listening' as const, moodSince: 0, reduceMotion: false };
    const pitches = [0.3, 0.6, 0.9, 1.2].map((t) => performer.frame(t, options).head.pitch);
    expect(Math.max(...pitches) - Math.min(...pitches)).toBeGreaterThan(0.02);
  });
});
