/** Small variations around the installed voice preserve the relative tone contour.
 * Keep the same pacing and register whenever a speaker returns. */
const delivery: Record<string, [pace: number, pitch: number]> = {
  mo: [0.97, 1.075],
  lu: [0.96, 1.03],
  hex: [0.88, 0.92],
  rover: [1.02, 1.03],
  merchant: [0.94, 0.84],
  captain: [0.92, 0.92],
  princess: [1.03, 1.08],
  willow: [1.01, 1.04],
  scholar: [0.9, 0.86],
  child: [1.04, 1.12],
  gardener: [0.95, 0.98],
  signal: [0.96, 1.02],
  android: [0.92, 0.8],
  rival: [0.9, 0.94],
  coder: [1.03, 1.06],
  driver: [0.94, 0.91],
  li: [1.02, 1.04],
  ming: [1.04, 0.96],
  mum: [0.95, 0.98],
  waiter: [1, 1.05],
  boss: [0.92, 0.93],
  wang: [1.03, 0.97],
  anna: [1.02, 1.06],
  david: [0.97, 0.92],
  auntie: [0.93, 0.97],
  lin: [1.04, 0.99],
  mark: [0.98, 0.94],
  teacher: [0.92, 1],
  hong: [1, 1.03],
  mary: [1.04, 1.06],
  zhang: [0.99, 0.95],
  doctor: [0.91, 0.94],
  clerk: [1.01, 1.03],
};
export function deliveryFor(id: string | undefined): [number, number] {
  return id ? (delivery[id] ?? [1, 1]) : [1, 1];
}

// Stable speaker identities in the local AISHELL-3 model. Pace and pitch
// remain the fallback for devices still installing the cast.
const ids: Record<string, number> = {
  mo: 66,
  lu: 67,
  hex: 70,
  driver: 58,
  li: 6,
  ming: 21,
  mum: 13,
  waiter: 1,
  boss: 40,
  wang: 15,
  anna: 31,
  david: 10,
  auntie: 36,
  lin: 32,
  mark: 52,
  teacher: 46,
  hong: 16,
  mary: 5,
  zhang: 60,
  doctor: 69,
  clerk: 51,
  rover: 9,
  merchant: 25,
  captain: 76,
  princess: 33,
  willow: 28,
  scholar: 75,
  gardener: 48,
  child: 14,
  signal: 7,
  android: 100,
  rival: 98,
  coder: 3,
};
export function speakerId(id: string | undefined): number | undefined {
  return id ? ids[id] : undefined;
}

// The English scene track uses both offline speakers. The translator keeps
// the listener's own preferred English voice.
const lowerRegister = new Set([
  'driver',
  'ming',
  'boss',
  'wang',
  'david',
  'lin',
  'mark',
  'teacher',
  'zhang',
  'doctor',
  'merchant',
  'captain',
  'scholar',
  'android',
  'rival',
]);
export function englishSpeaker(id: string | undefined): number {
  return id && lowerRegister.has(id) ? 1 : 0;
}
