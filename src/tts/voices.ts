/**
 * What a voice speaks; the Chinese ones match ChineseTarget. A Mandarin voice
 * reading Cantonese text still speaks Mandarin.
 */
export type SpokenLanguage = 'en' | 'mandarin' | 'cantonese';

/** Model settings handed to sherpa-onnx; paths are inside the voice's directory. */
export interface VitsConfig {
  model: string;
  tokens: string;
  lexicon?: string;
  /** espeak-ng data directory (Piper voices). */
  dataDir?: string;
  /** Text normalisation rules (numbers, dates), comma separated. */
  ruleFsts?: string;
}

export interface Voice {
  id: string;
  language: SpokenLanguage;
  gender: 'female' | 'male';
  /** Proper name of the voice, not translated. */
  name: string;
  vits: VitsConfig;
  /** Seconds of compute per second of speech on a desktop CPU, one thread (docs/tts.md). */
  realTimeFactor: number;
}

/**
 * Voices offered for download, all sherpa-onnx VITS models (docs/tts.md has
 * the measurements). Ids must match scripts/tts-config.mjs.
 */
export const VOICES: readonly Voice[] = [
  {
    id: 'zh-huayan',
    language: 'mandarin',
    gender: 'female',
    name: 'Huayan',
    vits: {
      model: 'zh_CN-huayan-medium.onnx',
      tokens: 'tokens.txt',
      dataDir: 'espeak-ng-data',
    },
    realTimeFactor: 0.35,
  },
  {
    id: 'zh-cast',
    language: 'mandarin',
    gender: 'male',
    name: 'AISHELL-3',
    vits: {
      model: 'model.onnx',
      tokens: 'tokens.txt',
      lexicon: 'lexicon.txt',
      ruleFsts: 'number.fst,date.fst,phone.fst,new_heteronym.fst',
    },
    realTimeFactor: 0.4,
  },
  {
    id: 'yue-xiaomai',
    language: 'cantonese',
    gender: 'female',
    name: 'Xiaomai',
    vits: {
      model: 'vits-cantonese-hf-xiaomaiiwn.onnx',
      tokens: 'tokens.txt',
      lexicon: 'lexicon.txt',
      ruleFsts: 'rule.fst',
    },
    realTimeFactor: 2.7,
  },
  {
    id: 'en-lessac',
    language: 'en',
    gender: 'female',
    name: 'Lessac',
    vits: {
      model: 'en_US-lessac-medium.onnx',
      tokens: 'tokens.txt',
      dataDir: 'espeak-ng-data',
    },
    realTimeFactor: 0.5,
  },
  {
    id: 'en-ryan',
    language: 'en',
    gender: 'male',
    name: 'Ryan',
    vits: {
      model: 'en_US-ryan-medium.onnx',
      tokens: 'tokens.txt',
      dataDir: 'espeak-ng-data',
    },
    realTimeFactor: 0.46,
  },
];

export function findVoice(id: string): Voice | undefined {
  return VOICES.find((voice) => voice.id === id);
}

export function isVoiceId(value: unknown): value is string {
  return typeof value === 'string' && VOICES.some((voice) => voice.id === value);
}

export const DEFAULT_ENGLISH_VOICE = 'en-lessac';

/**
 * Picks the downloaded voice for a language. English uses the chosen English
 * voice, else any English one. Chinese voices must match the requested variety. Null if nothing fits.
 */
export function pickVoice(
  language: SpokenLanguage,
  downloaded: ReadonlySet<string>,
  englishVoice: string,
): Voice | null {
  const have = (voice: Voice): boolean => downloaded.has(voice.id);
  if (language === 'en') {
    const chosen = findVoice(englishVoice);
    if (chosen && chosen.language === 'en' && have(chosen)) {
      return chosen;
    }
    return VOICES.find((v) => v.language === 'en' && have(v)) ?? null;
  }
  const exact = VOICES.find((v) => v.language === language && have(v));
  if (exact) {
    return exact;
  }
  return null;
}
