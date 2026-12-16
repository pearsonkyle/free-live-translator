import { StoryPanel } from './StoryPanel';
import { useEffect, useId, useRef, type JSX } from 'react';
import type {
  SceneLine,
  Face,
  Gesture,
  PropId,
  SceneId,
  Speaker,
  Spot,
} from '../../../content/clips';
import { useSettings, type Settings } from '../../../app/settings';
import { SETS } from './backdrops';
import { FEET, HEIGHT, HORIZON, WIDTH } from './geometry';
import { hasPortraits } from './portraits';
import { RetroCel, Ensemble } from './RetroCel';
import { Character } from './Character';
import { PROP_ART } from './props';
import { lookOf, type Mouth } from './timing';
import { Manga } from './Manga';
import './scene.css';
import './flat.css';

/**
 * Our own scenes: a place drawn in layers, the people in it, and, while a
 * line plays, the speaker talking in time with the voice. The picture moves
 * only when a line is played, one thing at a time: a short push-in on the
 * speaker, their mouth, and at most one cut-in or gesture per line. With
 * reduced motion it stays still.
 *
 * Retro scenes use a painted cel where available and inked SVG elsewhere.
 * Flat and Storybook keep the alternate SVG designs.
 */

const X: Record<Spot, number> = { left: 78, middle: 180, right: 282 };
/** How far the camera leans in on the speaker. */
const PUSH = 1.06;

/** What changes while a line plays. */
export interface SceneLive {
  frame?: SceneLine['frame'];
  /** True while a line is being played. */
  playing: boolean;
  mouth: Mouth;
  reading?: string;
  cutaway?: SceneLine['cutaway'];
  wide?: SceneLine['wide'];
  face: Face;
  gesture: Gesture | null;
  /** The thing the picture cuts in to, with its word, once that word has been said. */
  closeUp: { prop: PropId; word: string; reading: string; lang: string } | null;
}

function facingOf(speaker: Speaker, speakers: readonly Speaker[]): 1 | -1 {
  if (speaker.spot === 'left') {
    return 1;
  }
  if (speaker.spot === 'right') {
    return -1;
  }
  return speakers.some((one) => one.spot === 'right') ? 1 : -1;
}

const cameraOn = (x: number): string => {
  const y = 128;
  return `translate(${String(-x * (PUSH - 1))}px, ${String(-y * (PUSH - 1))}px) scale(${String(PUSH)})`;
};

/** Leans in on whoever is speaking when a line starts; stays put while paused. */
function useCamera(focus: number | null, playing: boolean, still: boolean) {
  const ref = useRef<SVGGElement | null>(null);

  useEffect(() => {
    const camera = ref.current;
    if (!camera) return;
    // CSS interpolates from the actual pose if a line is skipped mid-pan.
    if (still) camera.style.transform = 'none';
    else if (playing && focus !== null) camera.style.transform = cameraOn(focus);
  }, [focus, playing, still]);
  return ref;
}

// A diagonal second panel leaves the speaking face and full caption unobstructed.
function Cutaway({
  art,
  left,
}: {
  art: NonNullable<SceneLine['cutaway']>;
  left: boolean;
}): JSX.Element {
  const id = useId();
  const edge = left ? 'M193 0 L159 220' : 'M201 0 L167 220';
  return (
    <g className={left ? 'story-insert from-left' : 'story-insert'} aria-hidden="true">
      <defs>
        <clipPath id={id}>
          <path d={edge + (left ? ' H0 V0 Z' : ' H360 V0 Z')} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <image
          href={import.meta.env.BASE_URL + 'scenes/detail-' + art + '.webp'}
          x={left ? -24 : 151}
          y={-3}
          width={230}
          height={226}
          preserveAspectRatio={art === 'kite' ? 'xMinYMid slice' : 'xMidYMid slice'}
        />
      </g>
      <path d={edge} stroke="#1f1727" strokeWidth="6" />
      <path d={edge} stroke="#fff6dc" strokeWidth="3" />
    </g>
  );
}

function Landscape({ shot }: { shot: NonNullable<SceneLine['wide']> }): JSX.Element {
  const spectral = ['notebook', 'branches', 'ferry', 'hill'].includes(shot);
  const rain = shot === 'skyline' || shot === 'midnight';
  return (
    <g className="story-wide" aria-hidden="true">
      <image
        href={import.meta.env.BASE_URL + 'scenes/wide-' + shot + '.webp'}
        width={WIDTH}
        height={HEIGHT}
        preserveAspectRatio="xMidYMid slice"
      />
      {Array.from({ length: 18 }, (_, i) => (
        <g key={i} transform={`translate(${String((i * 89) % 360)},${String((i * 43) % 220)})`}>
          {rain ? (
            <path
              className="rainfall"
              d="M0 -10L-3 8"
              stroke="#b5daff"
              strokeWidth=".8"
              style={{ animationDelay: String(-i * 0.27) + 's' }}
            />
          ) : (
            <circle
              r={spectral ? 1.8 : 1}
              fill={spectral ? '#9bfffc' : '#ffeba2'}
              className={spectral ? 'mist-seed' : 'glint'}
              style={{ animationDelay: String(-i * 0.46) + 's' }}
            />
          )}
        </g>
      ))}
      {shot === 'route' && (
        <path
          d="M5 184 Q149 49 350 127"
          className="flight-path"
          fill="none"
          stroke="#fff4a8"
          strokeWidth="2"
          strokeDasharray="6 8"
        />
      )}
      {shot === 'tape' && (
        <g transform="translate(78,76)">
          {Array.from({ length: 21 }, (_, i) => (
            <rect
              key={i}
              x={i * 10}
              width="5"
              height={10 + ((i * 19) % 55)}
              fill="#5afff2"
              className="equalizer-bar"
              style={{ animationDelay: String(-i * 0.14) + 's' }}
            />
          ))}
        </g>
      )}
    </g>
  );
}

/** The cut-in: the thing being talked about, up close, above the people's heads. */
const CLOSE_UP_WIDTH = 92;

/**
 * Where the close-up card goes: top centre, or with someone standing in the
 * middle, the top corner away from the speaker so it covers no face.
 */
function closeUpX(speakers: readonly Speaker[], speaker: Speaker | null): number {
  if (!speakers.some((one) => one.spot === 'middle')) {
    return (WIDTH - CLOSE_UP_WIDTH) / 2;
  }
  return speaker?.spot === 'right' ? 8 : WIDTH - CLOSE_UP_WIDTH - 8;
}

function CloseUp({
  closeUp,
  x,
}: {
  closeUp: NonNullable<SceneLive['closeUp']>;
  x: number;
}): JSX.Element {
  const Art = PROP_ART[closeUp.prop];
  const width = CLOSE_UP_WIDTH;
  // The outer group places the card; the inner one animates, since a CSS
  // transform would replace the placing transform attribute.
  return (
    <g transform={`translate(${String(x)} 5)`}>
      <g className="scene-closeup">
        <rect className="scene-closeup-shadow" x={3} y={4} width={width} height={78} rx={12} />
        <rect className="scene-closeup-card" x={0} y={0} width={width} height={78} rx={12} />
        <g transform="translate(25 1) scale(0.66)">
          <Art />
        </g>
        <text
          className="scene-closeup-word"
          x={width / 2}
          y={60}
          textAnchor="middle"
          lang={closeUp.lang}
        >
          {closeUp.word}
        </text>
        <text className="scene-closeup-reading" x={width / 2} y={72} textAnchor="middle">
          {closeUp.reading}
        </text>
      </g>
    </g>
  );
}

export function SceneArt({
  episode,
  math,
  scene,
  speakers,
  speaking,
  label,
  live,
  still = false,
  style,
  fill = false,
}: {
  episode?: string;
  math?: SceneLine['math'];
  scene: SceneId;
  speakers: readonly Speaker[];
  /** The id of the speaker of the current line. */
  speaking: string | null;
  /** What the picture shows; without one it is decoration. */
  label?: string | undefined;
  /** While a clip plays; a still picture without it. */
  live?: SceneLive | undefined;
  /** Reduced motion: nothing moves. */
  still?: boolean;
  /** The look; without one, the learner's choice in Settings. */
  style?: Settings['sceneStyle'] | undefined;
  /** Fill a box of another shape (set in CSS), trimming the edges, instead of fitting in it. */
  fill?: boolean;
}): JSX.Element {
  const chosen = useSettings((settings) => settings.sceneStyle);
  const drawn = style ?? chosen;
  const uid = `scene${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const set = SETS[scene];
  const speaker = speakers.find((one) => one.id === speaking) ?? null;
  const camera = useCamera(speaker ? X[speaker.spot] : null, live?.playing ?? false, still);
  if (episode?.startsWith('count-'))
    return (
      <Manga
        mouth={speaking === 'mo' && live?.playing && !still ? live.mouth : 'closed'}
        episode={episode}
        math={math}
        label={label}
        playing={!!live?.playing && !still}
      />
    );
  const outdoor = set.kind === 'outdoor';
  const cel =
    drawn === 'retro' &&
    ((scene === 'cafe' && speakers.some((s) => s.id === 'waiter')) ||
      (scene === 'classroom' && speakers.some((s) => s.id === 'teacher')) ||
      (scene === 'metro' && speakers.some((s) => s.id === 'mark')))
      ? scene
      : null;

  return (
    <svg
      className={`scene-art ${drawn} scene-${scene}${still ? ' still' : live?.playing ? ' playing' : ''}`}
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      {...(fill ? { preserveAspectRatio: 'xMidYMid slice' } : {})}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <defs>
        <linearGradient id={`${uid}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="scene-wall-top" />
          <stop offset="1" className="scene-wall-bottom" />
        </linearGradient>
        <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="scene-floor-back" />
          <stop offset="1" className="scene-floor-front" />
        </linearGradient>
        <radialGradient id={`${uid}-spot`}>
          <stop offset="0" className="scene-glow-in" />
          <stop offset="1" className="scene-glow-out" />
        </radialGradient>
        <linearGradient id={`${uid}-ray`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="scene-ray-in" />
          <stop offset="1" className="scene-ray-out" />
        </linearGradient>
        <radialGradient id={`${uid}-vignette`} cx="0.5" cy="0.42" r="0.78">
          <stop offset="0.62" className="scene-vignette-in" />
          <stop offset="1" className="scene-vignette-out" />
        </radialGradient>
        <clipPath id={`${uid}-frame`}>
          <rect x={0} y={0} width={WIDTH} height={HEIGHT} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid}-frame)`}>
        <g ref={camera} className="scene-camera">
          {cel ? (
            <RetroCel scene={cel} speaker={speaker?.id ?? null} live={still ? undefined : live} />
          ) : drawn === 'retro' && hasPortraits(speakers) ? (
            <Ensemble
              scene={scene}
              speakers={speakers}
              speaking={speaking}
              live={still ? undefined : live}
            />
          ) : (
            <>
              <rect x={0} y={0} width={WIDTH} height={HORIZON} fill={`url(#${uid}-wall)`} />
              <rect
                x={0}
                y={HORIZON}
                width={WIDTH}
                height={HEIGHT - HORIZON}
                fill={`url(#${uid}-floor)`}
              />
              {set.kind === 'room' && (
                <g>
                  <path
                    className="scene-floor-line"
                    d={[-100, -20, 60, 140, 220, 300, 380, 460]
                      .map(
                        (x) =>
                          `M${String(180 + (x - 180) * 0.4)} ${String(HORIZON)} L${String(x)} ${String(HEIGHT)}`,
                      )
                      .join(' ')}
                  />
                  <rect className="scene-skirting" x={0} y={HORIZON - 4} width={WIDTH} height={5} />
                </g>
              )}
              {outdoor && (
                <rect className="scene-horizon" x={0} y={HORIZON - 1} width={WIDTH} height={2} />
              )}
              <set.back />
              {set.kind === 'room' && (
                <path
                  fill={`url(#${uid}-ray)`}
                  d={`M58 0 h46 l118 ${String(HORIZON + 34)} h-72 Z M128 0 h22 l94 ${String(HORIZON + 34)} h-38 Z`}
                />
              )}
              {speaker && (
                <ellipse cx={X[speaker.spot]} cy={118} rx={66} ry={80} fill={`url(#${uid}-spot)`} />
              )}
              {speakers.map((one, i) => {
                const look = lookOf(one, i);
                const talking = one.id === speaking;
                const scale = look.age === 'child' ? 0.8 : 1;
                return (
                  <g
                    key={one.id}
                    transform={`translate(${String(X[one.spot])} ${String(FEET)}) scale(${String(scale)})`}
                  >
                    <Character
                      look={look}
                      facing={facingOf(one, speakers)}
                      mouth={talking && live && !still ? live.mouth : 'closed'}
                      face={talking && live ? live.face : 'neutral'}
                      gesture={talking && live ? live.gesture : null}
                      speaking={talking}
                    />
                  </g>
                );
              })}
              <set.front />
            </>
          )}
        </g>
        <rect x={0} y={0} width={WIDTH} height={HEIGHT} fill={`url(#${uid}-vignette)`} />
        {drawn === 'retro' && live?.playing && !still && live.cutaway && speaker && (
          <Cutaway key={live.cutaway} art={live.cutaway} left={speaker.spot === 'right'} />
        )}
        {drawn === 'retro' && !still && live?.wide && <Landscape shot={live.wide} />}
        {episode && live?.frame && drawn === 'retro' && (
          <StoryPanel key={live.frame} episode={episode} frame={live.frame} />
        )}
        {live?.closeUp && !live.frame && (
          <CloseUp key={live.closeUp.word} closeUp={live.closeUp} x={closeUpX(speakers, speaker)} />
        )}
      </g>
    </svg>
  );
}
