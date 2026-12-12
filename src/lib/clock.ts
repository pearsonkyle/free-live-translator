/**
 * The current time in milliseconds, for event handlers. One place to read the
 * clock, so tests can set it and render code never reads it by accident.
 */
export const clock = {
  now: (): number => Date.now(),
};
