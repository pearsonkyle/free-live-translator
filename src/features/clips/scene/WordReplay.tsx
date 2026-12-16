import type { JSX } from 'react';
import readings from '../../../../content/clips/readings.json';
import { speechChars } from '../../../engines/align/align';
import { useLocale } from '../../../i18n/context';
import type { ClipLine } from '../../../content/clips';
import type { LessonText } from '../../learn/useLearn';
import { useVoice } from '../../words/voiceContext';
import { recordingFor } from '../recordings';

const transcript: Readonly<Record<string, string>> = readings;

export function WordReplay({
  line,
  lesson,
  pause,
  rate,
  selected,
  select,
}: {
  line: ClipLine;
  lesson: LessonText;
  pause: () => void;
  rate: number;
  selected: number | null;
  select: (start: number | null) => void;
}): JSX.Element | null {
  const voice = useVoice();
  const locale = useLocale();
  const file = recordingFor(line, lesson.voice);
  // Word dividers in the transcript keep repeated words distinct and let the
  // controls work even before the dictionary has finished downloading.
  const words = file ? transcript[file]?.split('|') : null;
  if (!file || !words) return null;
  const chars = speechChars(line.zh);
  const action = locale === 'en' ? 'Replay word' : locale === 'zh-Hans' ? '重听' : '重聽';
  // In 哪儿 and 玩儿 the final 儿 colours the preceding vowel. Keep the
  // written character for lookup without allocating it a second audio span.
  const ranges = [];
  let written = 0;
  let spoken = 0;
  for (const raw of words) {
    const length = raw.split(' ').length;
    const name = lesson.display(chars.slice(written, written + length).join(''));
    const reading = raw.replace(/(nǎ|nà|zhè|diǎn|wán) ér$/u, '$1r');
    const first = spoken;
    written += length;
    spoken += reading.split(' ').length;
    ranges.push({ first, last: spoken, reading, name });
  }
  return (
    <div className="word-replay" lang={lesson.kind === 'pinyin' ? 'zh-Latn' : 'yue-Latn'}>
      {ranges.map(({ first, last, reading, name }) => {
        return (
          <button
            type="button"
            className="spoken-word"
            key={first}
            aria-label={action + ' · ' + name + ' · ' + reading}
            title={action + ' · ' + name}
            aria-pressed={selected === first}
            onClick={() => {
              pause();
              select(first);
              const done = (): void => {
                select(null);
              };
              voice.speak(
                name,
                lesson.voice,
                rate,
                done,
                undefined,
                undefined,
                1,
                undefined,
                {
                  src: import.meta.env.BASE_URL + 'scenes/audio/' + file + '.mp3',
                  first,
                  last,
                  total: spoken,
                },
                done,
              );
            }}
          >
            {reading}
          </button>
        );
      })}
    </div>
  );
}
