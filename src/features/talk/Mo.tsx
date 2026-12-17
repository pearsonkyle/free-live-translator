import { useEffect, useState, type JSX } from 'react';
import { useReducedMotion } from '../../app/motion';
import { StarCatShot } from '../clips/scene/StarCatShot';
import type { Mouth } from '../clips/scene/timing';
import './mo.css';
import { STEP, type Track } from './useMo';
export function Mo({
  track,
  listening = false,
}: {
  track: Track | null;
  listening?: boolean;
}): JSX.Element {
  const still = useReducedMotion();
  const [pose, setPose] = useState<{ line: Track; mouth: Mouth } | null>(null);
  useEffect(() => {
    if (!track || still) return;
    let timer = 0;
    const advance = () => {
      const elapsed = Math.max(0, performance.now() - track.start);
      const index = Math.floor(elapsed / STEP);
      const mouth = track.frames[index] ?? 'closed';
      setPose((old) => (old?.line === track && old.mouth === mouth ? old : { line: track, mouth }));
      if (index < track.frames.length) timer = window.setTimeout(advance, STEP - (elapsed % STEP));
    };
    advance();
    return () => {
      window.clearTimeout(timer);
    };
  }, [track, still]);
  const mouth = !still && pose?.line === track ? pose.mouth : 'closed';
  return (
    <span
      className="mo-live"
      aria-hidden="true"
      data-listening={listening && !still}
      data-speaking={!!track && !still}
    >
      <StarCatShot shot="professor" speaker="mo" mouth={mouth} />
    </span>
  );
}
