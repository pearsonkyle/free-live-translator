/** Cache Storage name for the translation model files (written by the worker). */
export const MT_CACHE_NAME = 'mt-models-v1';

/** True once the translation model has been downloaded on this browser (see hasSpeechCache). */
export async function hasTranslationCache(storage: CacheStorage | undefined): Promise<boolean> {
  if (!storage) {
    return false;
  }
  try {
    return await storage.has(MT_CACHE_NAME);
  } catch {
    return false;
  }
}
