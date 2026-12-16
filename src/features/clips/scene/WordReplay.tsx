import type { JSX } from 'react';
import readings from '../../../../content/clips/readings.json';
import solos from '../../../../content/clips/solos.json';
import starts from '../../../../content/clips/starts.json';
import { speechChars } from '../../../engines/align/align';
import { readSyllable } from '../../../engines/romanise/pinyin';
import { useLocale } from '../../../i18n/context';
import type { ClipLine } from '../../../content/clips';
import type { LessonText } from '../../learn/useLearn';
import { waveLine, type WaveLine } from '../../talk/waveLine';
import { useVoice } from '../../words/voiceContext';
import { speakerId, deliveryFor } from '../cast';
import { recordingFor } from '../recordings';

const actorWords: Readonly<Record<string, Readonly<Record<string, string>>>> = solos;
export function actorTake(
  actor: string | undefined,
  word: string,
  reading: string,
): string | undefined {
  return actor ? actorWords[actor]?.[word + '|' + reading] : undefined;
}
export const transcript: Readonly<Record<string, string>> = readings;
export const onsets: Readonly<Record<string, number[]>> = starts;

export interface WordPlayback {
  offset: number;
  wave: WaveLine;
}

export function numbered(sound: string): string {
  const { base, tone } = readSyllable(sound);
  return base + String(tone);
}

/** Map both the written and spoken slots. A rhotic 儿 shares the preceding sound. */
export function wordSlots(script: string) {
  const sounds: string[] = [];
  const offsets: number[] = [];
  const groups = script.split('|').map((raw) => {
    const start = offsets.length;
    const reading = raw.replace(/(nǎ|nà|zhè|diǎn|wán) ér$/u, '$1r');
    const parts = reading.split(' ');
    for (let i = 0; i < raw.split(' ').length; i++)
      offsets.push(sounds.length + Math.min(i, parts.length - 1));
    sounds.push(...parts);
    return { start, end: offsets.length, reading };
  });
  return { groups, sounds, offsets };
}

export function useWordReplay({
  line,
  lesson,
  pause,
  rate,
  selected,
  select,
  animate,
}: {
  line: ClipLine | undefined;
  lesson: LessonText;
  pause: () => void;
  rate: number;
  selected: number | null;
  select: (start: number | null) => void;
  animate: (playback: WordPlayback | null) => void;
}): {
  buttons: JSX.Element;
  open: (text: string, offset: number, show: () => void) => void;
} | null {
  const voice = useVoice();
  const locale = useLocale();
  const file = line && recordingFor(line, lesson.voice);
  const script = file && transcript[file];
  if (!line || !file || !script) return null;
  const text = lesson.display(line.zh);
  const chars = speechChars(text);
  const actor = line.speaker;
  const original = speechChars(line.zh);
  const { groups, sounds, offsets } = wordSlots(script);
  const action = locale === 'en' ? 'Replay word' : locale === 'zh-Hans' ? '重听' : '重聽';
  function play(start: number, end: number, show?: () => void): void {
    pause();
    const first = offsets[start],
      final = offsets[end - 1];
    if (first === undefined || final === undefined || !file) {
      show?.();
      return;
    }
    select(start);
    const done = () => {
      select(null);
      animate(null);
      show?.();
    };
    const name = chars.slice(start, end).join('');
    const syllables = sounds.slice(first, final + 1);
    const reading = lesson.voice === 'mandarin' ? syllables.map(numbered) : syllables;
    const key = reading.join(' ');
    const solo =
      lesson.voice === 'mandarin'
        ? actorTake(actor, original.slice(start, end).join(''), syllables.join(' '))
        : undefined;
    const base = import.meta.env.BASE_URL + 'scenes/audio/';
    voice.speak(
      name,
      lesson.voice,
      rate,
      done,
      (timing) => {
        animate({ offset: start, wave: waveLine(reading, lesson.kind, timing) });
      },
      key,
      deliveryFor(actor)[1],
      lesson.voice === 'mandarin' ? speakerId(actor) : undefined,
      {
        src: base + file + '.mp3',
        solo: solo ? base + solo + '.mp3' : undefined,
        first,
        last: final + 1,
        total: sounds.length,
        starts: onsets[file],
      },
      done,
    );
  }
  return {
    open: (word, offset, show) => {
      const start = speechChars(text.slice(0, offset)).length;
      play(start, start + speechChars(word).length, show);
    },
    buttons: (
      <div className="word-replay" lang={lesson.kind === 'pinyin' ? 'zh-Latn' : 'yue-Latn'}>
        {groups.map(({ start, end, reading }) => {
          const name = chars.slice(start, end).join('');
          return (
            <button
              type="button"
              className="spoken-word"
              key={start}
              aria-label={action + ' · ' + name + ' · ' + reading}
              title={action + ' · ' + name}
              aria-pressed={selected !== null && selected >= start && selected < end}
              onClick={() => {
                play(start, end);
              }}
            >
              {reading}
            </button>
          );
        })}
      </div>
    ),
  };
}
