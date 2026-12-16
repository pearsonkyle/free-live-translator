import { useEffect, useId, useRef, type JSX } from 'react';
import type { Face, Gesture, PropId, SceneId, Speaker, Spot } from '../../../content/clips';
import { useSettings, type Settings } from '../../../app/settings';
import { SETS } from './backdrops';
import { FEET, HEIGHT, HORIZON, WIDTH } from './geometry';
import { hasPortraits } from './portraits';
import { RetroCel, Ensemble } from './RetroCel';
import { Character } from './Character';
import { PROP_ART } from './props';
import { lookOf, type Mouth } from './timing';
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
const CAMERA_MS = 320;

/** What changes while a line plays. */
export interface SceneLive {
  /** True while a line is being played. */
  playing: boolean;
  mouth: Mouth;
  reading?: string;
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
  const shown = useRef('none');
  useEffect(() => {
    const camera = ref.current;
    if (!camera || still || !playing || focus === null) {
      return;
    }
    const next = cameraOn(focus);
    if (next === shown.current) {
      return;
    }
    const from = shown.current;
    shown.current = next;
    if (typeof camera.animate !== 'function') {
      camera.style.transform = next;
      return;
    }
    camera.animate([{ transform: from }, { transform: next }], {
      duration: CAMERA_MS,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      fill: 'forwards',
    });
  }, [focus, playing, still]);
  return ref;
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
  scene,
  speakers,
  speaking,
  label,
  live,
  still = false,
  style,
  fill = false,
}: {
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
  const outdoor = set.kind === 'outdoor';
  const cel =
    drawn === 'retro' &&
    ((scene === 'cafe' && speakers.some((s) => s.id === 'waiter')) ||
      (scene === 'classroom' && speakers.some((s) => s.id === 'teacher')) ||
      scene === 'metro')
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
        {live?.closeUp && (
          <CloseUp key={live.closeUp.word} closeUp={live.closeUp} x={closeUpX(speakers, speaker)} />
        )}
      </g>
    </svg>
  );
}
