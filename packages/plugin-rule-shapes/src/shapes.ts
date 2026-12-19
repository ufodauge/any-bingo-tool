import {
  definePattern,
  findPatternMatches,
  type CellField,
  type Pattern,
  type PatternDef,
  type PatternMatch,
} from "@any-bingo/rule-kit/board/patterns.ts";
import type { UnitPoint } from "@any-bingo/rule-kit/board/unitGrid.ts";

import { keyAt } from "#/grid.ts";

export const RANDOM_TAKE_CELLS = 2;

export const SHAPE_IDS = ["triple", "cube", "diamond", "plus", "line", "hold"] as const;

export type ShapeId = (typeof SHAPE_IDS)[number];

export const SHAPE_PATTERNS: Readonly<Record<ShapeId, PatternDef<ShapeId>>> = {
  triple: definePattern("triple", ["??#", "?#?", "#??"], "quarter-turns"),
  cube: definePattern("cube", ["##", "##"], "fixed"),
  diamond: definePattern("diamond", ["?#?", "#.#", "?#?"], "fixed"),
  plus: definePattern("plus", ["?#?", "###", "?#?"], "fixed"),
  line: definePattern("line", ["#####"], "quarter-turns"),
  hold: definePattern("hold", ["#?#", "###", "#?#"], "quarter-turns"),
};

const PATTERNS: readonly PatternDef<ShapeId>[] = SHAPE_IDS.map((id) => SHAPE_PATTERNS[id]);

export type ShapeCells = {
  readonly side: number;
  readonly colors: readonly number[];
  readonly obstacles: ReadonlySet<number>;
  readonly invincible: ReadonlySet<number>;
};

const fieldOf = (
  { side, colors, obstacles }: ShapeCells,
  ownsColor: (color: number) => boolean,
): CellField => ({
  width: side,
  height: side,
  isFilled: (point) => ownsColor(colors[keyAt(side, point)] ?? 0),
  isVacant: (point) => {
    const key = keyAt(side, point);
    return colors[key] === 0 && !obstacles.has(key);
  },
});

/**
 * @example centerOfPoints([{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }]) // => { x: 1, y: 1 }
 * @example centerOfPoints([{ x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }]) // => { x: 5, y: 2 }
 * @example centerOfPoints([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]) // => undefined
 */
export const centerOfPoints = (points: readonly UnitPoint[]): UnitPoint | undefined => {
  if (points.length === 0) return undefined;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const isOddSpan = (min: number, max: number): boolean => (max - min) % 2 === 0;
  return isOddSpan(minX, maxX) && isOddSpan(minY, maxY)
    ? { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }
    : undefined;
};

export const centerOfMatch = ({ filled }: PatternMatch<ShapeId>): UnitPoint | undefined =>
  centerOfPoints(filled);

const filledPointsOf = ({ cells }: Pattern): UnitPoint[] =>
  cells.flatMap((row, y) => row.flatMap((cell, x) => (cell === "filled" ? [{ x, y }] : [])));

/**
 * @example hasCenter("diamond") // => true
 * @example hasCenter("cube") // => false
 */
export const hasCenter = (id: ShapeId): boolean =>
  SHAPE_PATTERNS[id].variants.every(
    (variant) => centerOfPoints(filledPointsOf(variant)) !== undefined,
  );

export const findShapes = (
  cells: ShapeCells,
  ownsColor: (color: number) => boolean,
): PatternMatch<ShapeId>[] =>
  findPatternMatches(fieldOf(cells, ownsColor), PATTERNS).filter(({ filled }) =>
    filled.some((point) => !cells.invincible.has(keyAt(cells.side, point))),
  );
