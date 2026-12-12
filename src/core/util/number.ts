/**
 * @example clamp(9, { min: 0, max: 3 }) // => 3
 * @example clamp(-1, { min: 0, max: 3 }) // => 0
 */
export const clamp = (value: number, { min, max }: { min: number; max: number }): number =>
  Math.max(min, Math.min(max, value));
