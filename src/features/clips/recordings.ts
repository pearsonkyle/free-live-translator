import mandarin from '../../../content/clips/takes.json';
import cantonese from '../../../content/clips/cantonese.json';
import english from '../../../content/clips/english.json';
import type { ClipLine } from '../../content/clips';
import type { SpokenLanguage } from '../../tts/voices';

const tracks: Record<SpokenLanguage, Record<string, Record<string, string>>> = {
  mandarin,
  cantonese,
  en: english,
};

/** Exact role, language and script match. Edits fall back to live synthesis. */
export function recordingFor(line: ClipLine, language: SpokenLanguage): string | undefined {
  const text = language === 'en' ? line.en : line.zh;
  return line.speaker ? tracks[language][line.speaker]?.[text] : undefined;
}
