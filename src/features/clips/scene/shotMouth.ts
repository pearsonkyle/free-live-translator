import type { SceneLine } from '../../../content/clips';
export type Shot = NonNullable<NonNullable<SceneLine['math']>['shot']>;

// Coordinates in the cropped cels. Cover just the painted open jaw when
// the waveform falls, leaving the original whiskers and fur intact.
export const jaws: Partial<Record<Shot, [string, string]>> = {
  professor: ['translate(215 117) rotate(6)', '#1c181a'],
  demand: ['translate(135 147) rotate(40) scale(1 1.26)', '#191518'],
  star: ['translate(166 145) scale(.73 .9)', '#1b1614'],
  birthday: ['translate(207 95) rotate(6) scale(1.2 1.3)', '#281c19'],
  bill: ['translate(193 82) rotate(6) scale(1.15 1.50)', '#181517'],
};
// Local transforms in the five painted shots where Lulu speaks on camera.
export const lulu: Partial<Record<Shot, string>> = {
  search: 'translate(229 131) rotate(12) scale(.45)',
  crystal: 'translate(247 163) rotate(-35) scale(.48)',
  box: 'translate(237 141) rotate(16) scale(.49)',
  demand: 'translate(304 156) rotate(-32) scale(.5)',
  star: 'translate(259 127) rotate(-12) scale(.55)',
};
export function onCamera(shot: Shot, speaker: string | null): boolean {
  return speaker === 'lu' ? !!lulu[shot] : speaker === 'mo' && (!!jaws[shot] || shot === 'roof');
}
