import type { Face } from '../../../content/clips';
import { MathSpeaker } from './MathSpeaker';
import { onCamera } from './shotMouth';
import { StarCatShot } from './StarCatShot';
import { SCENE_CLIPS } from '../clipData';
import { CatPanel } from './ProfessorMo';
import type { Mouth } from './timing';
import { useId, useState, type JSX } from 'react';
import type { SceneLine } from '../../../content/clips';
import { useLocale } from '../../../i18n/context';
import './manga.css';

type Cue = NonNullable<SceneLine['math']>;
const openings = new Map(SCENE_CLIPS.map((c) => [c.id, c.lines[0]?.math?.shot]));
const isClass = (id: string) => id.startsWith('count-') && Number(id.slice(6)) >= 7;
type Quiz = NonNullable<Cue['quiz']>;

// A worked strategy for each transfer question, shown after an attempt.
const strategies: Record<string, readonly [string, string, string]> = {
  '−2 + 5': [
    'Use two steps to reach zero. Then move three more to the right.',
    '先走两步到零，再向右走三步。',
    '先走兩步到零，再向右走三步。',
  ],
  'x + 3 = 9 → x': [
    'Subtract three from both sides. Check by adding three back.',
    '两边同时减三，再加三验算。',
    '兩邊同時減三，再加三驗算。',
  ],
  '(1, 2) + (2, 1)': [
    'Add the first coordinates together, then the second coordinates.',
    '横坐标相加，纵坐标相加。',
    '橫坐標相加，縱坐標相加。',
  ],
  'x = 3 → 2x': [
    'Double the horizontal coordinate. Three plus three makes six.',
    '横坐标加倍，三加三等于六。',
    '橫坐標加倍，三加三等於六。',
  ],
  '3 + 2': [
    'Start at three and count on two more.',
    '从三开始，再数两个。',
    '從三開始，再數兩個。',
  ],
  '10 − 3': [
    'Start at ten and count back three steps.',
    '从十开始，倒数三步。',
    '從十開始，倒數三步。',
  ],
  '12 − 5': [
    'Take two off twelve to make ten. Then take away three more.',
    '十二先减二到十，再减三。',
    '十二先減二到十，再減三。',
  ],
  '12 ÷ 3': [
    'Share twelve drops equally among three bottles. How many in each?',
    '把十二滴平分到三瓶，每瓶几滴？',
    '把十二滴平分到三瓶，每瓶幾滴？',
  ],
  '8 ÷ 4': [
    'Count how many lengths of four fit into eight.',
    '八里面有几个四？',
    '八裡面有幾個四？',
  ],
  '100 − 98': [
    'Count up from 98 to 100. Each step is one percent of the original light.',
    '从九十八数到一百，每步是原亮度的百分之一。',
    '從九十八數到一百，每步是原亮度的百分之一。',
  ],
  '6 + 6': [
    'Make ten with five from each group. Now add the two leftover fish.',
    '两组各拿五条凑十，再加剩下的两条鱼。',
    '兩組各拿五條湊十，再加剩下的兩條魚。',
  ],
  '8 ÷ 2': [
    'Split eight fish cakes evenly between Mo and Lulu.',
    '把八个鱼饼平分给小墨和露露。',
    '把八個魚餅平分給小墨和露露。',
  ],
  '12 ÷ 4': [
    'A different planet takes four days per orbit. Count by fours up to twelve.',
    '另一颗行星四天转一圈。四个四个数到十二。',
    '另一顆行星四天轉一圈。四個四個數到十二。',
  ],
};

export function NumberCheck({ quiz, onAnswer }: { quiz: Quiz; onAnswer: () => void }): JSX.Element {
  const [choice, choose] = useState<string | null>(null);
  const locale = useLocale();
  const prompt = locale === 'en' ? 'Your turn' : locale === 'zh-Hans' ? '你来算一算' : '你來算一算';
  const retry = locale === 'en' ? 'Try again' : locale === 'zh-Hans' ? '再试一次' : '再試一次';
  const result = choice === quiz.answer;
  const strategy = strategies[quiz.question]?.[locale === 'en' ? 0 : locale === 'zh-Hans' ? 1 : 2];
  return (
    <div className="number-check">
      <div className="row wrap">
        <strong>{prompt}</strong>
        <span className="number-equation">
          {quiz.question} = {result ? quiz.answer : '?'}
        </span>
      </div>
      <div className="row wrap">
        {quiz.options.map((n) => (
          <button
            key={n}
            type="button"
            className="btn"
            aria-pressed={choice === n}
            onClick={() => {
              onAnswer();
              choose(n);
            }}
          >
            {n}
          </button>
        ))}
        <strong role="status">{choice && (result ? '✓ ' + quiz.answer : retry)}</strong>
      </div>
      {choice && strategy && <p className="small">{strategy}</p>}
    </div>
  );
}

// Each chapter is a single contact sheet. Sample inside the gutters so
// neighbouring panels never bleed into the frame during a cut.
function Panel({
  student = false,
  episode,
  panel,
  mouth,
  caption,
}: {
  episode: string;
  panel: number;
  mouth: Mouth;
  caption: string;
  student?: boolean;
}): JSX.Element {
  const maskId = useId();
  if (episode === 'count-01' || isClass(episode))
    return (
      <CatPanel student={student} episode={episode} panel={panel} mouth={mouth} label={caption} />
    );
  const href = import.meta.env.BASE_URL + 'scenes/' + episode + '.webp';
  // Fit two crops of the painted worlds to the lesson's exact diameter ratio.
  if (episode === 'count-05' && panel === 3)
    return (
      <svg width="100%" height="100%" viewBox="0 0 360 220">
        <rect width="360" height="220" fill="#060e20" />
        {Array.from({ length: 55 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 71) % 360}
            cy={(i * i * 29) % 220}
            r={i % 4 === 0 ? 1 : 0.5}
            fill="#cee7ff"
          />
        ))}
        {[35, 70].map((radius, i) => (
          <g key={radius} transform={`translate(${i === 0 ? '80' : '240'} 97)`}>
            <clipPath id={maskId + String(i)}>
              <circle r={radius} />
            </clipPath>
            <g clipPath={'url(#' + maskId + String(i) + ')'}>
              <svg
                overflow="hidden"
                x={-radius}
                y={-radius}
                width={radius * 2}
                height={radius * 2}
                viewBox={i === 0 ? '41 439 261 261' : '412 459 203 203'}
              >
                <image href={href} width="1280" height="768" />
              </svg>
            </g>
            <circle
              r={radius}
              fill="none"
              stroke={i === 0 ? '#72f0ff' : '#ffb264'}
              strokeWidth="1.5"
            />
            <path d={`M-${String(radius)} 0H${String(radius)}`} stroke="white" strokeWidth="2" />
            <circle r="3" fill="#fff" stroke="#251927" />
            <text y="-10" textAnchor="middle" fontWeight="bold" fontSize="18" fill="white">
              {i === 0 ? 'A' : 'B'}
            </text>
          </g>
        ))}
      </svg>
    );
  const x = ((panel - 1) % 2) * 640 + 12;
  const y = panel > 2 ? 396 : 12;
  return (
    <svg
      viewBox={`${String(x)} ${String(y)} 616 360`}
      width="100%"
      height="100%"
      overflow="hidden"
      preserveAspectRatio="xMidYMid slice"
    >
      <image href={href} width="1280" height="768" />
      {episode === 'count-06' && panel === 2 && (
        <g transform="translate(786 181)">
          <circle r="12" fill="#18172c" className="transit-dot" />
        </g>
      )}
      {episode === 'count-05' && panel === 4 && (
        <g>
          <rect x="1060" y="405" width="208" height="128" fill="#192e25" />
          <text x="1164" y="477" fontSize="32" textAnchor="middle" fill="#f1ffe6">
            4 ÷ 2 = 2
          </text>
        </g>
      )}
    </svg>
  );
}

function Diagram({ episode, label }: { episode: string; label: string }): JSX.Element | null {
  const n = Number(label.replace('¥', '').split(' ').at(-1));
  if (episode === 'count-04') {
    const rain = label.includes('÷') || label === '3 + ?';
    const pieces = rain ? 3 : label.includes('2') ? 2 : 0;
    return (
      <g transform="translate(233 10)">
        <rect width="116" height="56" rx="9" fill="#1d182b" stroke="white" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${String(22 + i * 36)} 7)`}>
            <path
              d="M-7 0H7V6H5V10Q14 12 14 20V36Q14 42 8 42H-8Q-14 42 -14 36V20Q-14 12 -5 10V6H-7Z"
              fill="#413565"
              stroke="#c1bfff"
              strokeWidth="1.5"
            />
            {Array.from({ length: pieces }, (_, j) => (
              <g
                key={j}
                transform={`translate(${String(rain ? (j - 1) * 8 : 0)} ${String(rain ? 26 : 19 + j * 14)})`}
              >
                <g
                  className="count-piece"
                  style={{ animationDelay: String((j * 3 + i) * 0.11) + 's' }}
                >
                  {rain ? (
                    <path d="M0 -6Q7 5 0 5Q-7 5 0 -6" fill="#74eaff" />
                  ) : (
                    <path d="M0 -7L2 -2L7 -2L3 1L4 6L0 3L-4 6L-3 1L-7 -2L-2 -2Z" fill="#ffdf68" />
                  )}
                </g>
              </g>
            ))}
          </g>
        ))}
      </g>
    );
  }
  if (!Number.isInteger(n) || n < 1 || n > 10 || episode === 'count-06' || episode === 'count-05')
    return null;
  return (
    <g transform={`translate(${String(348 - Math.min(n, 5) * 21)} 10)`}>
      <rect
        width={Math.min(n, 5) * 21}
        height={n > 5 ? 44 : 23}
        rx="9"
        fill="#1d182b"
        stroke="#fff"
      />
      {Array.from({ length: n }, (_, i) => (
        <g
          key={i}
          transform={`translate(${String((i % 5) * 21 + 10)} ${String(Math.floor(i / 5) * 21 + 11)})`}
        >
          <g className="count-piece" style={{ animationDelay: String(i * 0.085) + 's' }}>
            {episode === 'count-01' && label.includes(' ') ? (
              <path d="M-9 -5L-4 -2Q2 -9 9 0Q2 9 -4 2L-9 5Z" fill="#75ddff" />
            ) : (
              <circle r="7" fill="#ffd24d" stroke="#fff3ab" strokeWidth="1.5" />
            )}
          </g>
        </g>
      ))}
    </g>
  );
}

export function Manga({
  speaker,
  face,
  mouth,
  episode,
  math,
  label,
  playing,
}: {
  episode: string;
  mouth: Mouth;
  math: Cue | undefined;
  speaker: string | null;
  face: Face;
  label: string | undefined;
  playing: boolean;
}): JSX.Element {
  const panel = math?.panel ?? 1;
  const recap = !!math?.quiz;
  const opening = openings.get(episode);
  const shot = math ? math.shot : opening;
  const caption = math?.label ?? '';
  const board = !shot && isClass(episode) && !recap;
  const student = board && speaker === 'lu';
  const visible = shot
    ? onCamera(shot, speaker)
    : speaker === 'mo' && (board || episode === 'count-01');
  const insetSpeaker = speaker && math && !visible;
  const moMouth = speaker === 'mo' ? mouth : 'closed';
  const width = Math.max(47, caption.length * 11 + 24);
  return (
    <svg
      className={'scene-art manga' + (playing ? ' playing' : '')}
      viewBox="0 0 360 220"
      {...(label ? { role: 'img', 'aria-label': label + ' ' + caption } : { 'aria-hidden': true })}
    >
      <rect width="360" height="220" fill="#191728" />
      {recap ? (
        [1, 2, 3, 4].map((n, i) => {
          const inset = n === 1 ? opening : n === 4 ? shot : undefined;
          return (
            <g
              key={n}
              transform={`translate(${String((i % 2) * 179 + 3)} ${String(Math.floor(i / 2) * 109 + 3)})`}
            >
              <g className="recap-frame" style={{ animationDelay: String(i * 0.105) + 's' }}>
                <rect x="-1" y="-1" width="177" height="107" fill="white" />
                <svg width="175" height="105">
                  {inset ? (
                    <StarCatShot
                      shot={inset}
                      speaker={n === 4 ? speaker : null}
                      face={face}
                      mouth={n === 4 ? mouth : 'closed'}
                    />
                  ) : (
                    <Panel
                      episode={episode}
                      panel={n}
                      caption={episode === 'count-01' && n === 1 ? '0' : ''}
                      mouth={n === 4 ? moMouth : 'closed'}
                    />
                  )}
                </svg>
              </g>
            </g>
          );
        })
      ) : (
        <g key={shot ?? panel} className="manga-panel">
          {shot ? (
            <StarCatShot shot={shot} speaker={speaker} face={face} mouth={mouth} />
          ) : (
            <Panel
              student={student}
              episode={episode}
              panel={panel}
              caption={caption}
              mouth={moMouth}
            />
          )}
        </g>
      )}
      {math && !recap && !shot && !isClass(episode) && (
        <Diagram key={caption} episode={episode} label={caption} />
      )}
      {math && (recap || !shot || episode === 'count-01') && (
        <g transform={recap ? `translate(${String(180 - width / 2)},92)` : 'translate(12 172)'}>
          <g key={caption} className="math-burst">
            <rect x="3" y="4" rx="6" width={width} height="35" fill="#21182b" />
            <rect
              rx="6"
              width={width}
              height="35"
              fill="#fff6d6"
              stroke="#21182b"
              strokeWidth="2.5"
            />
            <text
              x={width / 2}
              y="24"
              fill="#241725"
              textAnchor="middle"
              fontWeight="900"
              fontSize="18"
            >
              {caption}
            </text>
          </g>
        </g>
      )}
      {recap && shot && (
        <g className="mo-finale">
          <StarCatShot shot={shot} speaker={speaker} face={face} mouth={mouth} />
        </g>
      )}
      {insetSpeaker && (
        <MathSpeaker
          speaker={speaker}
          face={face}
          mouth={mouth}
          x={student ? 277 : episode === 'count-04' && !recap ? 45 : 315}
          y={student ? 93 : recap ? 168 : episode === 'count-01' && !shot ? 44 : 171}
          radius={student ? 62 : recap ? 32 : 37}
        />
      )}
    </svg>
  );
}
