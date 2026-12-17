import type { UnitPoint } from "@any-bingo/rule-kit/board/unitGrid.ts";

export const SIDE_MIN = 6;

/**
 * @example keyAt(6, { x: 2, y: 1 }) // => 8
 */
export const keyAt = (side: number, { x, y }: UnitPoint): number => x + y * side;

/**
 * @example pointOf(6, 8) // => { x: 2, y: 1 }
 */
export const pointOf = (side: number, key: number): UnitPoint => ({
  x: key % side,
  y: Math.floor(key / side),
});
