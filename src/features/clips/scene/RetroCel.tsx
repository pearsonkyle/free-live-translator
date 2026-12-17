import { PaintedSet } from './PaintedSet';
import type { Speaker, SceneId } from '../../../content/clips';
import { useId, type JSX } from 'react';
import type { SceneLive } from './SceneArt';
import { HEIGHT, WIDTH } from './geometry';

import { actors, cast, type Portrait, type Actor } from './portraits';
function Lips({ actor, live }: { actor: Actor; live: SceneLive | undefined }): JSX.Element {
  const [x, y, angle, scale] = actor.mouth;
  // Keep ü distinct from i even when the syllable carries a tone mark.
  const vowel =
    live?.reading
      ?.replace(/[ǖǘǚǜü]/giu, 'u')
      .normalize('NFD')
      .replace(/\p{M}/gu, '') ?? '';
  const rounded = /[ou]/i.test(vowel) && !/[ae]/i.test(vowel);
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
            d={
              live?.face === 'sad'
                ? 'M-15 3 Q0 -5 15 3'
                : live?.face === 'happy'
                  ? 'M-18 -4 Q0 10 17 -4'
                  : 'M-16 0 Q0 2 16 0'
            }
          />
        ) : live?.face === 'sad' ? (
          <g transform={shape === 'mid' ? 'scale(.82 .55)' : undefined}>
            <path d="M-16 4 Q-2 -11 16 4 Q5 8 -2 8 Q-11 8 -16 4Z" fill="#702c32" />
            <path d="M-9 5 Q0 1 9 5 Q0 8 -9 5Z" stroke="none" fill="#c66b65" />
          </g>
        ) : rounded || live?.face === 'surprised' ? (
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
        ) : live?.face !== 'happy' ? (
          <g>
            <path d="M-16 0Q-3 -7 16 -1Q12 10 0 10Q-10 10 -16 0Z" fill="#692631" />
            <path d="M-9 6Q0 1 9 6Q1 11 -9 6Z" stroke="none" fill="#e18373" />
            <path d="M-12 -1Q0 -4 12 -1Q0 1 -12 -1Z" stroke="none" fill="#fff2d5" />
          </g>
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
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const lens = ['teacher', 'doctor', 'waiter', 'boss', 'zhang'].includes(actor.id);
  return (
    <g className="cel-lids">
      <defs>
        <radialGradient id={'lid' + uid}>
          <stop offset=".8" stopColor={actor.skin} />
          <stop offset="1" stopColor={actor.skin} stopOpacity="0" />
        </radialGradient>
      </defs>
      {actor.eyes.map(([x, y, w, h, angle], i) => (
        <g key={i} transform={`translate(${String(x)} ${String(y)}) rotate(${String(angle)})`}>
          {/* Feather just the eyelid boundary, inside the glasses where present. */}
          <ellipse rx={w * (lens ? 1.18 : 1.29)} ry={h * 1.26} fill={`url(#lid${uid})`} />
          <g transform={`scale(${String(w / 20)} ${String(Math.min(1, h / 16))})`}>
            <path
              d="M-19 -4 Q-1 6 18 -4"
              fill="none"
              stroke="#592224"
              strokeOpacity=".25"
              strokeWidth="1.6"
            />
            <path
              d="M-21 -2 Q0 11 21 -2 C15 9 -13 11 -21 -2Z"
              fill="#291919"
              stroke="#291919"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </g>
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

const settings: Record<string, readonly SceneId[]> = {
  orbit: ['shop', 'street', 'taxi', 'metro'],
  river: ['classroom', 'park', 'street', 'home'],
  echo: ['office', 'clinic', 'street', 'park'],
};
function worldFor(id: string) {
  if (['rover', 'merchant', 'captain', 'princess'].includes(id)) return 'orbit';
  if (['willow', 'scholar', 'gardener', 'child'].includes(id)) return 'river';
  if (['signal', 'android', 'rival', 'coder'].includes(id)) return 'echo';
  return '';
}

/** A separate neck pivot keeps the shoulders seated. Overlap at the collar
 * prevents a gap during the anticipation and settling frames. */
function Rig({
  actor,
  live,
  active,
}: {
  actor: Portrait;
  live: SceneLive | undefined;
  active: boolean;
}): JSX.Element {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [mx, my] = actor.mouth;
  const image = (
    <image
      href={import.meta.env.BASE_URL + 'scenes/' + actor.id + '.webp'}
      filter={'url(#matte' + uid + ')'}
      width={actor.width}
      height={actor.height}
    />
  );
  const moving = live?.playing === true;
  const joint = my + 76;
  return (
    <g transform={`translate(${String(-mx)} ${String(-my)})`}>
      {/* Tighten only the transparent boundary before splitting the cel at the collar.
          Colour and ink inside the silhouette stay untouched. */}
      <defs>
        <filter id={'matte' + uid} colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.65" />
          <feComponentTransfer result="edge">
            <feFuncA type="linear" slope="5" intercept="-3.6" />
          </feComponentTransfer>
          <feComposite in="SourceGraphic" in2="edge" operator="in" />
        </filter>
      </defs>
      {moving && (
        <>
          <defs>
            <clipPath id={'jaw' + uid}>
              <rect width={actor.width} height={joint + 6} />
            </clipPath>
            <clipPath id={'coat' + uid}>
              <rect y={joint - 6} width={actor.width} height={actor.height} />
            </clipPath>
          </defs>
          <g clipPath={`url(#coat${uid})`}>{image}</g>
        </>
      )}
      <g
        className="neck"
        style={{ transformOrigin: `${String(mx - actor.facing * 56)}px ${String(joint)}px` }}
        data-face={active ? live?.face : undefined}
        data-gesture={active ? live?.gesture : undefined}
      >
        <g clipPath={moving ? `url(#jaw${uid})` : undefined}>{image}</g>
        {actor.id === 'li' && (
          <path d="M234 198l26 -19" stroke="#b62b36" strokeWidth="10" strokeLinecap="round" />
        )}
        {actor.id === 'android' && (
          <path
            className="circuit"
            d="M199 300l4 -16 17 -17 -5 -42 20 -20"
            fill="none"
            stroke="#72ffff"
            strokeWidth="3"
          />
        )}
        <Lids actor={actor} />
        {/* The matte thins the temple and far rim where they cross open air. */}
        {actor.id === 'doctor' && (
          <g fill="none" stroke="#271f18" strokeLinecap="round">
            <path d="M349 145 Q371 142 369 163 Q366 191 349 193" strokeWidth="2.2" />
            <path d="M351 164 L371 165" strokeWidth="4" />
          </g>
        )}
        <Lips actor={actor} live={active ? live : undefined} />
        {moving && active && live.face === 'surprised' && (
          <path
            className="reaction"
            d="M230 45l-7 -22m20 20 3 -25m12 31 12 -20"
            fill="none"
            stroke="#ffbd40"
            strokeWidth="6"
            strokeLinecap="round"
          />
        )}
      </g>
    </g>
  );
}
function Atmosphere({ world, setting }: { world: string; setting: string }): JSX.Element {
  return (
    <g aria-hidden="true">
      {world === 'orbit' && setting !== 'orbit0' && (
        <g className="sky-traffic">
          <path d="M0 0l-16 -3 5 3 -6 2Z" fill="#302d40" />
          <path d="M-13 0h-14" stroke="#ffd69c" strokeWidth="1.2" />
        </g>
      )}
      {setting === 'echo1' && (
        <g className="server-scan">
          <path d="M0 0H360" stroke="#68feff" strokeWidth="1" />
          <path d="M0 -3H360" stroke="#68feff" strokeWidth="6" opacity=".22" />
        </g>
      )}
      {setting !== 'echo1' &&
        Array.from({ length: 12 }, (_, i) => (
          <g
            key={i}
            transform={`translate(${String((i * 83 + 17) % 360)} ${String((i * 61 + 13) % 200)})`}
          >
            {world === 'river' && (setting === 'river0' || setting === 'river3') ? (
              <circle
                r="1.3"
                fill="#fff7cb"
                className="sun-dust"
                style={{ animationDelay: String(-i * 0.91) + 's' }}
              />
            ) : world === 'river' ? (
              <path
                className="petal"
                style={{ animationDelay: String(-i * 0.71) + 's' }}
                fill="#ffe1d2"
                d="M0 0Q3 -6 7 -1Q5 3 0 0"
              />
            ) : world === 'orbit' ? (
              <path
                className="glint"
                style={{ animationDelay: String(-i * 0.32) + 's' }}
                fill="#ffde92"
                d="M0 -4L1 -1L4 0L1 1L0 4L-1 1L-4 0L-1 -1Z"
              />
            ) : (
              <path
                className="rainfall"
                style={{ animationDelay: String(-i * 0.18) + 's' }}
                stroke="#9ad9ff"
                strokeWidth=".8"
                d="M0 0l-3 14"
              />
            )}
          </g>
        ))}
    </g>
  );
}
// The two spirits let scenery show through their sleeves, but their eyes
// and lips stay opaque enough for speech practice.
function Spirit({ children }: { children: JSX.Element }): JSX.Element {
  const uid = useId();
  return (
    <g className="river-spirit">
      <defs>
        <linearGradient id={uid + 'mist'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity=".78" />
          <stop offset=".4" stopColor="white" stopOpacity=".96" />
          <stop offset=".61" stopColor="white" stopOpacity=".75" />
          <stop offset=".98" stopColor="white" stopOpacity=".08" />
        </linearGradient>
        <mask
          id={uid + 'veil'}
          maskUnits="userSpaceOnUse"
          x="-500"
          y="-380"
          width="1000"
          height="760"
        >
          <rect x="-500" y="-345" width="1000" height="630" fill={`url(#${uid}mist)`} />
        </mask>
        <radialGradient id={uid + 'light'}>
          <stop stopColor="#edffff" />
          <stop offset=".4" stopColor="#70fffa" stopOpacity=".86" />
          <stop offset="1" stopColor="#16e3e8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="ghost-ink" mask={`url(#${uid}veil)`}>
        {children}
      </g>
      {[
        [119, -148],
        [-102, 123],
        [195, 40],
      ].map(([x, y], i) => (
        <g
          key={i}
          transform={`translate(${String(x)},${String(y)}) scale(${String(i === 0 ? 1 : 0.64)})`}
        >
          <g className="spirit-light" style={{ animationDelay: String(-i * 1.25) + 's' }}>
            <circle r="47" fill={`url(#${uid}light)`} />
            <path
              d="M-9 6 C-28 -12 9 -26 2 -49 C7 -31 30 -8 10 7 Q0 15 -9 6"
              fill="#8afff5"
              opacity=".85"
            />
            <path d="M-6 3 Q-9 -5 4 -24 Q15 9 0 8Z" fill="#f9fffc" />
          </g>
        </g>
      ))}
      {Array.from({ length: 11 }, (_, i) => (
        <circle
          key={i}
          className="mist-seed"
          style={{ animationDelay: String(-0.52 * i) + 's' }}
          cx={((i * 77) % 345) - 136}
          cy={50 + ((i * 53) % 148)}
          r={(i % 3) + 1.6}
          fill="#ccffff"
        />
      ))}
    </g>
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
  const world = worldFor(speakers[0]?.id ?? '');
  const setting = world
    ? world + String(settings[world]?.indexOf(scene) ?? 0)
    : scene === 'home'
      ? 'family'
      : scene === 'park' && speakers[0]?.id === 'mary'
        ? 'rain'
        : scene;
  return (
    <g className="ensemble">
      <PaintedSet setting={setting} />
      <rect width={WIDTH} height={HEIGHT} fill="#ffedca" opacity=".11" />
      {speakers.some((s) => s.id === 'child' || s.id === 'scholar') && (
        <rect width={WIDTH} height={HEIGHT} fill="#152a59" opacity=".29" />
      )}
      {live?.playing && (world || setting === 'rain') && (
        <Atmosphere world={world} setting={setting} />
      )}
      {speakers.map(({ id, spot }) => {
        const actor = cast.get(id);
        if (!actor) return null;
        const active = speaking === id;

        const facing = spot === 'right' ? -1 : spot === 'left' ? 1 : actor.facing;
        const scale = trio ? (spot === 'middle' ? 0.39 : 0.37) : 0.436;
        const x = spot === 'middle' ? 180 : spot === 'left' ? (trio ? 70 : 104) : trio ? 290 : 256;
        // Keep the painted hem below the frame, even for shorter portraits.
        const y = Math.max(
          spot === 'middle' ? 113 : 126,
          HEIGHT + 3 - (actor.height - actor.mouth[1]) * scale,
        );
        const portrait = <Rig actor={actor} live={live} active={active} />;
        const ghost = id === 'child' || id === 'scholar';
        return (
          <g
            key={id}
            className={active ? 'cel-actor talking' : 'cel-actor'}
            transform={`translate(${String(x)} ${String(y)}) scale(${String(scale * facing * actor.facing)} ${String(scale)})`}
          >
            {ghost ? <Spirit>{portrait}</Spirit> : portrait}
          </g>
        );
      })}
    </g>
  );
}
