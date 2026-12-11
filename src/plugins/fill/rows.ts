/** @example nextValue(2, 2) // => 0 */
const nextValue = (value: number, colorCount: number): number => (value + 1) % (colorCount + 1);

export const cycleAt = (row: readonly number[], key: number, colorCount: number): number[] =>
  row.map((v, i) => (i === key ? nextValue(v, colorCount) : v));
