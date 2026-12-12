import { systemEnvironment } from './appearance';
import { useSettings } from './settings';

/** True when the learner (or their device) asks for less motion. */
export function useReducedMotion(): boolean {
  const motion = useSettings((state) => state.motion);
  return motion === 'reduce' || (motion === 'system' && systemEnvironment().prefersReducedMotion);
}
