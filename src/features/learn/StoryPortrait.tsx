import type { JSX } from 'react';
import type { Story } from '../../content/course';
import type { SceneId } from '../../content/clips';
import { useReducedMotion } from '../../app/motion';
import type { WaveLine } from '../talk/waveLine';
import { useSceneLine } from '../clips/scene/useSceneLine';
import type { SceneLive } from '../clips/scene/SceneArt';
import { Ensemble, RetroCel } from '../clips/scene/RetroCel';
import { StarCatShot } from '../clips/scene/StarCatShot';
import { MathSpeaker } from '../clips/scene/MathSpeaker';
import '../clips/scene/scene.css';
import '../clips/scene/manga.css';

const sets: Record<string, SceneId> = {
  rover: 'shop',
  merchant: 'metro',
  princess: 'street',
  captain: 'taxi',
  willow: 'classroom',
  scholar: 'home',
  gardener: 'park',
  child: 'street',
  signal: 'street',
  android: 'clinic',
  coder: 'office',
  rival: 'park',
  driver: 'taxi',
  li: 'street',
  ming: 'family',
  mum: 'restaurant',
  waiter: 'cafe',
  boss: 'office',
  wang: 'office',
  anna: 'cafe',
  david: 'street',
  auntie: 'street',
  lin: 'park',
  hong: 'restaurant',
  mary: 'park',
  zhang: 'park',
  doctor: 'clinic',
  clerk: 'shop',
};
type Character = NonNullable<Story['character']>;

/** Use the clip's actual rig so the cover and the speaking character stay in register. */
export function StoryPortrait({
  actor,
  wave,
}: {
  actor: Character;
  wave: WaveLine | null;
}): JSX.Element {
  const still = useReducedMotion();
  const moment = useSceneLine(wave, still);
  const playing = !!wave && !moment.done && !still;
  const id = actor.id;
  const live: SceneLive = {
    playing,
    mouth: moment.mouth,
    reading: wave?.syllables[moment.syllable]?.reading ?? '',
    face: 'neutral',
    gesture: null,
    closeUp: null,
  };
  return (
    <svg
      className={'scene-art retro' + (playing ? ' playing' : ' still')}
      viewBox="0 0 360 220"
      aria-hidden="true"
    >
      {id === 'lu' || id === 'mo' ? (
        <StarCatShot
          shot={id === 'mo' ? 'professor' : 'search'}
          mouth={moment.mouth}
          speaker={id}
        />
      ) : id === 'hex' ? (
        <>
          <image
            href={import.meta.env.BASE_URL + 'scenes/mo-crystal.webp'}
            width="360"
            height="220"
            preserveAspectRatio="xMidYMid slice"
          />
          <MathSpeaker
            speaker="hex"
            mouth={moment.mouth}
            face="neutral"
            x={122}
            y={110}
            radius={97}
          />
        </>
      ) : id === 'mark' || id === 'teacher' ? (
        <g
          transform={
            id === 'teacher' ? 'translate(-352 -38) scale(2.08)' : 'translate(-70 -4) scale(2)'
          }
        >
          <RetroCel scene="classroom" speaker={id} live={live} />
        </g>
      ) : (
        <Ensemble
          scene={sets[id] ?? 'street'}
          speakers={[{ ...actor, spot: 'middle' }]}
          speaking={id}
          live={live}
        />
      )}
    </svg>
  );
}
