/** Cache Storage name for the speech model files (shared by the worker and the page). */
export const SPEECH_CACHE_NAME = 'sherpa-models-v1';

/**
 * True once a speech model download has started on this browser, so the app
 * can load the models by itself instead of asking first. The cache can be
 * evicted, and private browsing has none, so this is checked on every visit.
 */
export async function hasSpeechCache(storage: CacheStorage | undefined): Promise<boolean> {
  if (!storage) {
    return false;
  }
  try {
    return await storage.has(SPEECH_CACHE_NAME);
  } catch {
    return false;
  }
}
