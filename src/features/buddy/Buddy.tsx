import { useEffect, useState } from 'react';
import { contentStore } from '../../content/store';
import type { Outfit, WardrobeItem } from '../../content/wardrobe';
import type { Mood } from '../../engines/performance/performer';
import type { BuddyStage } from '../../three/BuddyStage';
import { canRender3d } from '../../three/support';
import { BuddyBackdrop } from './BuddyBackdrop';
import { BuddyPortrait } from './BuddyPortrait';
import { useReducedMotion, type BuddySpeech } from './speech';
import './buddy.css';

/**
 * The study buddy: in 3D when the buddy pack is downloaded and the device
 * can draw it, otherwise flat. The flat buddy shows while the 3D one loads,
 * so there is never an empty box. three.js loads only here, in its own chunk.
 */

export interface BuddyProps {
  outfit: Outfit;
  itemOf: (id: string) => WardrobeItem | undefined;
  mood: Mood;
  speech: BuddySpeech | null;
  /** '3d' tries 3D first; '2d' draws flat. */
  mode: '3d' | '2d';
  /** Spin slowly and turn by dragging (the wardrobe). */
  turntable?: boolean;
  size?: 'large' | 'small';
  label: string;
}

type Shown = '2d' | '3d';

export function Buddy({
  outfit,
  itemOf,
  mood,
  speech,
  mode,
  turntable = false,
  size = 'large',
  label,
}: BuddyProps) {
  const reduceMotion = useReducedMotion();
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<BuddyStage | null>(null);
  const [shown, setShown] = useState<Shown>('2d');
  const want3d = mode === '3d';

  // Load the head and start the stage once there is a canvas to draw on.
  useEffect(() => {
    if (!want3d || !canvas) {
      return;
    }
    const run = { cancelled: false };
    const stopped = (): boolean => run.cancelled;
    let made: BuddyStage | null = null;
    void (async () => {
      if (!canRender3d()) {
        return;
      }
      const head = await contentStore().buddyHead();
      if (stopped() || head.state !== 'ready') {
        return;
      }
      const { BuddyStage: Stage } = await import('../../three/BuddyStage');
      if (stopped()) {
        return;
      }
      made = await Stage.create(canvas, head.data, {
        outfit,
        itemOf,
        reduceMotion,
        turntable,
      });
      if (stopped()) {
        made.dispose();
        return;
      }
      setStage(made);
      setShown('3d');
    })().catch(() => {
      // Anything going wrong in 3D leaves the flat buddy in place.
    });
    return () => {
      run.cancelled = true;
      made?.dispose();
      setStage(null);
      setShown('2d');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- made once per canvas; later changes go through the setters below
  }, [want3d, canvas]);

  useEffect(() => {
    stage?.setOutfit(outfit, itemOf);
  }, [stage, outfit, itemOf]);
  useEffect(() => {
    stage?.setMood(mood);
  }, [stage, mood]);
  useEffect(() => {
    stage?.setReduceMotion(reduceMotion);
  }, [stage, reduceMotion]);
  useEffect(() => {
    stage?.setTurntable(turntable);
  }, [stage, turntable]);
  useEffect(() => {
    if (!stage) {
      return;
    }
    if (speech) {
      stage.say(speech.track, speech.startedAt);
    } else {
      stage.stopSpeaking();
    }
  }, [stage, speech]);

  return (
    <figure className={`buddy buddy-${size}`} data-buddy={shown} aria-label={label} role="img">
      <BuddyBackdrop id={outfit.items.backdrop} />
      {shown === '2d' && (
        <BuddyPortrait outfit={outfit} itemOf={itemOf} mood={mood} speech={speech} />
      )}
      {want3d && <canvas ref={setCanvas} className="buddy-canvas" data-shown={shown === '3d'} />}
    </figure>
  );
}
