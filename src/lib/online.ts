/**
 * True when the device says it has no connection. Things that are read
 * network first (model lists) then go straight to their stored copy instead
 * of making a request that can only fail.
 */
export function deviceOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}
