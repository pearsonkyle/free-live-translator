/**
 * Which Chinese the user's English is translated into.
 *
 * The bundled English to Chinese model (opus-mt-en-zh) only writes standard
 * Mandarin in Simplified characters: its target-language tags, including the
 * Cantonese ones, leave its output in Simplified Mandarin and leak tag pieces
 * into it (scripts/en-zh-eval.mjs). So "Cantonese" is the same standard
 * written Chinese in Hong Kong Traditional characters, which is how Cantonese
 * speakers in Hong Kong and abroad read formal Chinese. It is not colloquial
 * written Cantonese (佢哋, 係, 唔).
 */
export const CHINESE_TARGETS = ['mandarin', 'cantonese'] as const;
export type ChineseTarget = (typeof CHINESE_TARGETS)[number];

export function isChineseTarget(value: unknown): value is ChineseTarget {
  return typeof value === 'string' && (CHINESE_TARGETS as readonly string[]).includes(value);
}

/** The `lang` attribute for text in this target, so the right font is used. */
export function targetLang(target: ChineseTarget): 'zh-Hans' | 'zh-HK' {
  return target === 'cantonese' ? 'zh-HK' : 'zh-Hans';
}
