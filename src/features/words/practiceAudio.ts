import { readSyllable } from '../../engines/romanise/pinyin';
import readings from './drillReadings.json';

export const practiceSpeakers = [6, 13, 10, 58] as const;
const drillReadings = new Map(Object.entries(readings));

/** Only use a bundled example for the exact dictionary reading. */
export function practiceRecording(
  text: string,
  reading?: string,
  speaker: number = practiceSpeakers[0],
): string | undefined {
  const expected = drillReadings.get(text);
  if (!expected) return;
  if (reading?.trim()) {
    const key = reading
      .normalize('NFC')
      .trim()
      .toLowerCase()
      .split(/\s+/u)
      .map((s) => {
        const { base, tone } = readSyllable(s);
        return base.replace(/ü/g, 'v') + String(tone);
      })
      .join(' ');
    if (key !== expected) return;
  }
  const name = Array.from(text, (char) => char.charCodeAt(0).toString(16)).join('-');
  return `${import.meta.env.BASE_URL}pronunciation/${name}-${String(speaker)}.mp3`;
}

export function canCompare(
  text: string,
  reading: string | undefined,
  castReady: boolean | undefined,
): boolean {
  return drillReadings.has(text) ? !!practiceRecording(text, reading) : !!castReady;
}
