/** Small variations around the installed voice preserve the relative tone contour.
 * Keep the same pacing and register whenever a speaker returns. */
const delivery: Record<string, [pace: number, pitch: number]> = {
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
