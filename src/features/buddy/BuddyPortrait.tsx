import { useEffect, useState } from 'react';
import type { Outfit, WardrobeItem } from '../../content/wardrobe';
import { mouthPicture, type MouthPicture } from '../../engines/lipsync/visemes';
import { Performer, type Mood } from '../../engines/performance/performer';
import type { BuddySpeech } from './speech';

/**
 * The study buddy drawn flat, for devices without WebGL2, low memory, or
 * the learner's choice. The same lip-sync track picks one of six mouths;
 * the same performer decides when to blink. Clothes are flat shapes.
 */

type Mouth = MouthPicture | 'smile' | 'concern';

const darken = (hex: string, amount: number): string => {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number): string =>
    Math.round(((value >> shift) & 255) * (1 - amount))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(16)}${channel(8)}${channel(0)}`;
};

const INK = '#232323';

function MouthShape({ mouth }: { mouth: Mouth }) {
  const lips = '#b4535d';
  switch (mouth) {
    case 'closed':
      return (
        <path
          d="M134 198 Q150 201 166 198"
          stroke={lips}
          strokeWidth="5"
          strokeLinecap="round"
          fill="none"
        />
      );
    case 'open':
      return (
        <g>
          <ellipse cx="150" cy="200" rx="13" ry="10" fill="#3a1418" stroke={lips} strokeWidth="3" />
          <ellipse cx="150" cy="205" rx="7" ry="3.5" fill="#c25a68" />
        </g>
      );
    case 'round':
      return (
        <ellipse cx="150" cy="199" rx="7" ry="8" fill="#3a1418" stroke={lips} strokeWidth="4" />
      );
    case 'wide':
      return (
        <g>
          <rect
            x="134"
            y="193"
            width="32"
            height="11"
            rx="5.5"
            fill="#3a1418"
            stroke={lips}
            strokeWidth="3"
          />
          <rect x="138" y="195" width="24" height="3.5" rx="1.5" fill="#f4f0ea" />
        </g>
      );
    case 'teeth':
      return (
        <g>
          <path
            d="M136 196 Q150 193 164 196"
            stroke={lips}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <rect x="140" y="197" width="20" height="5" rx="2" fill="#f4f0ea" />
          <path
            d="M138 204 Q150 207 162 204"
            stroke={lips}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      );
    case 'smile':
      return (
        <path
          d="M133 193 Q150 209 167 193"
          stroke={lips}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      );
    case 'concern':
      return (
        <path
          d="M136 201 Q150 194 164 201"
          stroke={lips}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      );
    case 'rest':
      return (
        <path
          d="M137 198 Q150 202 163 198"
          stroke={lips}
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
      );
  }
}

function Eyes({ colour, closed, mood }: { colour: string; closed: boolean; mood: Mood }) {
  const brow = (x: number, side: -1 | 1) => {
    let inner = 0;
    let outer = 0;
    if (mood === 'happy' || mood === 'listening') {
      inner = -4;
      outer = -4;
    } else if (mood === 'hmm') {
      inner = -6;
      outer = 2;
    } else if (mood === 'thinking' && side === 1) {
      inner = -5;
      outer = -7;
    }
    const innerX = x - side * 12;
    const outerX = x + side * 12;
    return (
      <path
        d={`M${String(innerX)} ${String(140 + inner)} Q${String(x)} ${String(134 + (inner + outer) / 2)} ${String(outerX)} ${String(140 + outer)}`}
        stroke={INK}
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
    );
  };
  const look = mood === 'thinking' ? -2 : 0;
  return (
    <g>
      {brow(126, -1)}
      {brow(174, 1)}
      {[126, 174].map((x) =>
        closed ? (
          <path
            key={x}
            d={`M${String(x - 11)} 158 Q${String(x)} 163 ${String(x + 11)} 158`}
            stroke={INK}
            strokeWidth="3"
            fill="none"
          />
        ) : (
          <g key={x}>
            <ellipse cx={x} cy="158" rx="11" ry="7.5" fill="#f4f0ea" />
            <circle cx={x + look} cy={158 + look} r="5.5" fill={colour} />
            <circle cx={x + look} cy={158 + look} r="2.4" fill="#0b0b0d" />
            <circle cx={x + look + 1.8} cy={156 + look} r="1.2" fill="#ffffff" />
          </g>
        ),
      )}
    </g>
  );
}

function Hair({ id, colour, hatted }: { id: string | undefined; colour: string; hatted: boolean }) {
  if (id === undefined) {
    return null;
  }
  const crown =
    'M86 156 C80 96 112 66 150 66 C188 66 220 96 214 156 C208 124 194 106 174 100 C152 94 128 96 112 106 C98 116 90 134 86 156 Z';
  return (
    <g fill={colour}>
      {id === 'hair-bob' && (
        <path d="M84 150 C80 186 84 210 92 216 L108 214 L104 150 Z M216 150 C220 186 216 210 208 216 L192 214 L196 150 Z" />
      )}
      {!hatted && <path d={crown} />}
      {hatted && (
        <path d="M88 150 C88 134 92 124 98 118 L110 120 C104 130 100 140 100 152 Z M212 150 C212 134 208 124 202 118 L190 120 C196 130 200 140 200 152 Z" />
      )}
      {id === 'hair-bun' && !hatted && <circle cx="150" cy="60" r="20" />}
    </g>
  );
}

function Hat({ item }: { item: WardrobeItem | undefined }) {
  if (!item) {
    return null;
  }
  const colour = item.colour ?? '#ff9d00';
  switch (item.id) {
    case 'hat-beanie':
      return (
        <g stroke={INK} strokeWidth="2.5">
          <path d="M84 124 C84 74 116 56 150 56 C184 56 216 74 216 124 Z" fill={colour} />
          <rect x="80" y="112" width="140" height="22" rx="10" fill={darken(colour, 0.12)} />
          <circle cx="150" cy="52" r="10" fill={darken(colour, 0.12)} />
        </g>
      );
    case 'hat-cap':
      return (
        <g stroke={INK} strokeWidth="2.5">
          <path
            d="M150 120 C176 126 206 128 232 124 C232 132 214 140 186 138 Z"
            fill={darken(colour, 0.15)}
          />
          <path d="M86 126 C86 78 114 60 150 60 C186 60 214 78 214 126 Z" fill={colour} />
          <circle cx="150" cy="62" r="4" fill={darken(colour, 0.15)} />
        </g>
      );
    case 'hat-straw':
      return (
        <g stroke={INK} strokeWidth="2.5">
          <ellipse cx="150" cy="112" rx="104" ry="16" fill={colour} />
          <path d="M100 112 C100 76 118 62 150 62 C182 62 200 76 200 112 Z" fill={colour} />
          <rect x="100" y="96" width="100" height="12" fill="#b23a35" />
        </g>
      );
    case 'hat-grad':
      return (
        <g stroke={INK} strokeWidth="2.5">
          <path d="M96 118 C96 92 118 82 150 82 C182 82 204 92 204 118 Z" fill={colour} />
          <path d="M150 50 L232 76 L150 100 L68 76 Z" fill={colour} />
          <path d="M150 76 L222 82 L222 118" stroke="#e8c15a" strokeWidth="3" fill="none" />
          <circle cx="222" cy="120" r="5" fill="#e8c15a" />
        </g>
      );
    default:
      return null;
  }
}

function Glasses({ item }: { item: WardrobeItem | undefined }) {
  if (!item) {
    return null;
  }
  const colour = item.colour ?? INK;
  const lens =
    item.id === 'glasses-sun' ? { fill: '#14161c', fillOpacity: 0.85 } : { fill: 'none' };
  return (
    <g stroke={colour} strokeWidth="3.5">
      {item.id === 'glasses-square' ? (
        <>
          <rect x="108" y="146" width="36" height="26" rx="4" {...lens} />
          <rect x="156" y="146" width="36" height="26" rx="4" {...lens} />
        </>
      ) : (
        <>
          <circle cx="126" cy="159" r="16" {...lens} />
          <circle cx="174" cy="159" r="16" {...lens} />
        </>
      )}
      <path d="M142 156 Q150 151 158 156" fill="none" />
      <path d="M108 156 L90 152 M192 156 L210 152" />
    </g>
  );
}

function EarThings({ item }: { item: WardrobeItem | undefined }) {
  if (!item) {
    return null;
  }
  const colour = item.colour ?? '#ef3e36';
  if (item.id === 'ears-headphones') {
    return (
      <g stroke={INK} strokeWidth="2.5">
        <path
          d="M84 150 C80 84 112 60 150 60 C188 60 220 84 216 150"
          stroke={darken(colour, 0.2)}
          strokeWidth="9"
          fill="none"
        />
        <rect x="70" y="138" width="22" height="40" rx="9" fill={colour} />
        <rect x="208" y="138" width="22" height="40" rx="9" fill={colour} />
      </g>
    );
  }
  return (
    <g fill="none" stroke={colour} strokeWidth="3">
      <circle cx="88" cy="184" r="5" />
      <circle cx="212" cy="184" r="5" />
    </g>
  );
}

function Top({ item, skin }: { item: WardrobeItem | undefined; skin: string }) {
  const colour = item?.colour ?? '#8a8f99';
  const body = 'M26 360 C30 316 66 290 112 280 L188 280 C234 290 270 316 274 360 Z';
  return (
    <g>
      <rect x="126" y="214" width="48" height="76" rx="16" fill={darken(skin, 0.08)} />
      <path d={body} fill={colour} stroke={INK} strokeWidth="2.5" />
      {item?.id === 'top-tee' && (
        <path
          d="M122 281 Q150 300 178 281"
          fill="none"
          stroke={darken(colour, 0.25)}
          strokeWidth="4"
        />
      )}
      {item?.id === 'top-hoodie' && (
        <g>
          <path
            d="M100 286 C110 262 190 262 200 286 C188 300 112 300 100 286 Z"
            fill={darken(colour, 0.12)}
            stroke={INK}
            strokeWidth="2.5"
          />
          <path d="M138 296 v36 M162 296 v36" stroke="#f4f1ea" strokeWidth="3" />
        </g>
      )}
      {(item?.id === 'top-shirt' || item?.id === 'top-blazer') && (
        <g stroke={INK} strokeWidth="2">
          {item.id === 'top-blazer' && (
            <>
              <path d="M124 280 L150 360 L176 280 Z" fill="#f4f1ea" />
              <path d="M144 288 h12 l4 50 l-10 12 l-10 -12 Z" fill="#c0392b" />
              <path
                d="M112 280 L150 352 L128 296 Z M188 280 L150 352 L172 296 Z"
                fill={darken(colour, 0.15)}
              />
            </>
          )}
          <path
            d="M126 278 L150 296 L132 306 Z M174 278 L150 296 L168 306 Z"
            fill={item.id === 'top-shirt' ? colour : '#f4f1ea'}
          />
          {item.id === 'top-shirt' &&
            [312, 330, 348].map((y) => (
              <circle key={y} cx="150" cy={y} r="2.5" fill={darken(colour, 0.3)} />
            ))}
        </g>
      )}
      {(item?.id === 'top-mandarin' || item?.id === 'top-qipao') && (
        <g stroke={INK} strokeWidth="2">
          <rect x="124" y="262" width="52" height="22" rx="6" fill={darken(colour, 0.1)} />
          {item.id === 'top-mandarin' ? (
            [296, 314, 332, 350].map((y) => (
              <circle key={y} cx="150" cy={y} r="3.5" fill="#e8c15a" />
            ))
          ) : (
            <path
              d="M150 284 C164 296 180 300 196 312"
              stroke="#e8c15a"
              strokeWidth="3"
              fill="none"
            />
          )}
        </g>
      )}
    </g>
  );
}

function Scarf({ item }: { item: WardrobeItem | undefined }) {
  if (!item) {
    return null;
  }
  const colour = item.colour ?? '#8e5bd0';
  return (
    <g stroke={INK} strokeWidth="2.5">
      <rect x="110" y="262" width="80" height="26" rx="13" fill={colour} />
      <path d="M124 280 l-10 56 l20 2 l6 -54 Z" fill={darken(colour, 0.1)} />
    </g>
  );
}

function Pin({ item }: { item: WardrobeItem | undefined }) {
  if (!item) {
    return null;
  }
  return (
    <g strokeLinecap="round">
      <path d="M96 318 L116 300" stroke="#9a6b2f" strokeWidth="4" />
      <path d="M96 318 L90 326" stroke={item.colour ?? INK} strokeWidth="6" />
    </g>
  );
}

export interface BuddyPortraitProps {
  outfit: Outfit;
  itemOf: (id: string) => WardrobeItem | undefined;
  mood: Mood;
  speech: BuddySpeech | null;
  seed?: number;
}

interface Pose {
  blink: boolean;
  mouth: MouthPicture | null;
}

export function BuddyPortrait({ outfit, itemOf, mood, speech, seed = 7 }: BuddyPortraitProps) {
  const [performer] = useState(() => new Performer(seed));
  const [pose, setPose] = useState<Pose>({ blink: false, mouth: null });

  useEffect(() => {
    let timer = 0;
    let stopped = false;
    const tick = (): void => {
      if (stopped) {
        return;
      }
      const t = performance.now() / 1000;
      const blink = performer.blinkAt(t) > 0.5;
      const into = speech ? t - speech.startedAt / 1000 : -1;
      const live = speech !== null && into >= 0 && into < speech.track.duration;
      const mouth = live ? mouthPicture(speech.track.weightsAt(into)) : null;
      setPose((previous) =>
        previous.blink === blink && previous.mouth === mouth ? previous : { blink, mouth },
      );
      let wait: number;
      if (live || blink) {
        wait = 1 / 30;
      } else if (speech !== null && into < 0) {
        wait = Math.min(-into, Math.max(0.02, performer.nextBlinkAfter(t) - t));
      } else {
        wait = Math.max(0.02, performer.nextBlinkAfter(t) - t);
      }
      timer = window.setTimeout(tick, wait * 1000);
    };
    timer = window.setTimeout(tick, 0);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [performer, speech]);

  const worn = (slot: keyof Outfit['items']): WardrobeItem | undefined => {
    const id = outfit.items[slot];
    return id === undefined ? undefined : itemOf(id);
  };
  const hat = worn('hat');
  const restingMouth: Mouth = mood === 'happy' ? 'smile' : mood === 'hmm' ? 'concern' : 'rest';
  return (
    <svg className="buddy-portrait" viewBox="0 0 300 360" aria-hidden="true">
      <Top item={worn('top')} skin={outfit.skin} />
      <Scarf item={worn('neck')} />
      <Pin item={worn('pin')} />
      {outfit.items.hair === 'hair-bob' && (
        <path
          d="M84 150 C80 186 84 214 94 222 L206 222 C216 214 220 186 216 150 Z"
          fill={darken(outfit.hair, 0.12)}
        />
      )}
      <ellipse cx="88" cy="164" rx="11" ry="17" fill={darken(outfit.skin, 0.06)} />
      <ellipse cx="212" cy="164" rx="11" ry="17" fill={darken(outfit.skin, 0.06)} />
      <ellipse cx="150" cy="150" rx="63" ry="78" fill={outfit.skin} />
      {mood === 'happy' && (
        <g fill="#ef3e36" opacity="0.18">
          <circle cx="116" cy="182" r="11" />
          <circle cx="184" cy="182" r="11" />
        </g>
      )}
      <path
        d="M146 168 Q150 182 156 178"
        stroke={darken(outfit.skin, 0.25)}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <Eyes colour={outfit.eyes} closed={pose.blink} mood={mood} />
      <MouthShape mouth={pose.mouth ?? restingMouth} />
      <Hair id={outfit.items.hair} colour={outfit.hair} hatted={hat !== undefined} />
      <EarThings item={worn('ears')} />
      <Glasses item={worn('glasses')} />
      <Hat item={hat} />
    </svg>
  );
}
