import type { Speaker, SceneId } from '../../../content/clips';
import type { JSX } from 'react';
import type { SceneLive } from './SceneArt';
import { HEIGHT, WIDTH } from './geometry';

import { actors, cast, type Actor } from './portraits';
function Lips({ actor, live }: { actor: Actor; live: SceneLive | undefined }): JSX.Element {
  const [x, y, angle, scale] = actor.mouth;
  const vowel = live?.reading?.normalize('NFD').replace(/\p{M}/gu, '') ?? '';
  const rounded = /[ouü]/i.test(vowel) && !/[ae]/i.test(vowel);
  const wide = /i/i.test(vowel) && !/[ao]/i.test(vowel);
  const shape = live?.playing ? live.mouth : 'closed';
  return (
    <g
      transform={`translate(${String(x)} ${String(y)}) rotate(${String(angle)}) scale(${String(scale)})`}
      data-mouth={shape}
    >
      <g stroke="#422021" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round">
        {shape === 'closed' ? (
          <path
            fill="none"
            d={live?.face === 'sad' ? 'M-15 3 Q0 -3 15 3' : 'M-18 -2 Q-1 4 17 -2'}
          />
        ) : rounded ? (
          <ellipse
            fill="#772f2c"
            cy="1"
            rx={shape === 'mid' ? 6 : 9}
            ry={shape === 'mid' ? 4 : 10}
          />
        ) : shape === 'mid' ? (
          <path d="M-16 -1 Q1 -3 16 -1 Q4 9 -16 -1Z" fill="#9f4640" />
        ) : wide ? (
          <path d="M-20 -3 Q0 0 20 -3 Q8 11 -12 6Z" fill="#fff3d7" />
        ) : (
          <g>
            <path d="M-19 -5 Q1 -2 19 -5 Q14 15 -1 14 Q-14 13 -19 -5Z" fill="#772f2c" />
            <path d="M-12 6 Q-2 0 12 6 Q0 19 -12 6" stroke="none" fill="#e87f6c" />
            <path d="M-16 -4 Q0 -1 17 -4 L14 0 Q-3 2 -14 -1Z" stroke="none" fill="#fff5dc" />
          </g>
        )}
      </g>
    </g>
  );
}

/** Each eyelid is redrawn in its local frame. The painted face stays still. */
function Lids({ actor }: { actor: Actor }): JSX.Element {
  return (
    <g className="cel-lids">
      {actor.eyes.map(([x, y, w, h, angle], i) => (
        <g key={i} transform={`translate(${String(x)} ${String(y)}) rotate(${String(angle)})`}>
          <rect x={-w} y={-h} width={2 * w} height={2 * h} rx={h * 0.65} fill={actor.skin} />
          <path
            d={`M${String(-w)} 0 Q0 ${String(h * 0.67)} ${String(w)} 0 Q1 ${String(h)} ${String(-w)} 0`}
            fill="#291919"
            stroke="#291919"
            strokeWidth="1.4"
          />
        </g>
      ))}
    </g>
  );
}

export function RetroCel({
  scene,
  speaker,
  live,
}: {
  scene: keyof typeof actors;
  speaker: string | null;
  live: SceneLive | undefined;
}): JSX.Element {
  const cafe = scene === 'cafe';
  return (
    <svg
      width={WIDTH}
      height={HEIGHT}
      viewBox={cafe ? '0 0 1152 640' : '0 0 1152 704'}
      preserveAspectRatio="xMidYMid slice"
      overflow="hidden"
    >
      <g transform={cafe ? 'translate(1152 0) scale(-1 1)' : undefined}>
        <image
          href={import.meta.env.BASE_URL + 'scenes/' + scene + '.webp'}
          width="1152"
          height={cafe ? 640 : 704}
        />
        {actors[scene].map((actor) => (
          <g key={actor.id} className={speaker === actor.id ? 'cel-actor talking' : 'cel-actor'}>
            <Lids actor={actor} />
            <Lips actor={actor} live={speaker === actor.id ? live : undefined} />
          </g>
        ))}
        {cafe && (
          <g
            className="cel-steam"
            stroke="#fff7df"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M410 602 q-15 -18 0 -36 t0 -36" />
            <path d="M440 604 q12 -16 0 -33 t0 -34" />
          </g>
        )}
      </g>
    </svg>
  );
}

export function Ensemble({
  scene,
  speakers,
  speaking,
  live,
}: {
  scene: SceneId;
  speakers: readonly Speaker[];
  speaking: string | null;
  live: SceneLive | undefined;
}): JSX.Element {
  const trio = speakers.length === 3;
  const setting =
    scene === 'home' ? 'family' : scene === 'park' && speakers[0]?.id === 'mary' ? 'rain' : scene;
  const path = import.meta.env.BASE_URL + 'scenes/';
  return (
    <g className="ensemble">
      <image
        width={WIDTH}
        height={HEIGHT}
        preserveAspectRatio="xMidYMid slice"
        href={path + 'set-' + setting + '.webp'}
      />
      <rect width={WIDTH} height={HEIGHT} fill="#ffedca" opacity=".11" />
      {speakers.map(({ id, spot }) => {
        const actor = cast.get(id);
        if (!actor) return null;
        const active = speaking === id;
        const [mx, my] = actor.mouth;
        const facing = spot === 'right' ? -1 : spot === 'left' ? 1 : actor.facing;
        const scale = trio ? (spot === 'middle' ? 0.32 : 0.36) : 0.445;
        const x = spot === 'middle' ? 180 : spot === 'left' ? (trio ? 70 : 104) : trio ? 290 : 256;
        const y = spot === 'middle' ? 104 : 126;
        return (
          <g
            key={id}
            className={active ? 'cel-actor talking' : 'cel-actor'}
            transform={`translate(${String(x)} ${String(y)}) scale(${String(scale * facing * actor.facing)} ${String(scale)})`}
          >
            <g className="portrait-motion" data-gesture={active ? live?.gesture : undefined}>
              <g transform={`translate(${String(-mx)} ${String(-my)})`}>
                <image href={path + id + '.webp'} width={actor.width} height="640" />
                {id === 'li' && (
                  <path
                    d="M234 198l26 -19"
                    stroke="#b62b36"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                )}
                <Lids actor={actor} />
                <Lips actor={actor} live={active ? live : undefined} />
              </g>
            </g>
          </g>
        );
      })}
    </g>
  );
}
