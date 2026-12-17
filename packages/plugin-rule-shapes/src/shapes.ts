import {
  definePattern,
  findPatternMatches,
  type CellField,
  type PatternDef,
  type PatternMatch,
} from "@any-bingo/rule-kit/board/patterns.ts";
import type { UnitPoint } from "@any-bingo/rule-kit/board/unitGrid.ts";

import { keyAt } from "#/grid.ts";

export type ShapeId = "triple" | "cube" | "diamond" | "plus" | "line" | "hold";

export const SHAPE_POINTS: Readonly<Record<ShapeId, number>> = {
  triple: 1,
  cube: 2,
  diamond: 2,
  plus: 3,
  line: 3,
  hold: 2,
};

export const PLUS_TAKES = 2;

export const SHAPE_IDS: readonly ShapeId[] = ["triple", "cube", "diamond", "plus", "line", "hold"];

export const SHAPE_PATTERNS: Readonly<Record<ShapeId, PatternDef<ShapeId>>> = {
  triple: definePattern("triple", ["..#", ".#.", "#.."], "quarter-turns"),
  cube: definePattern("cube", ["##", "##"], "fixed"),
  diamond: definePattern("diamond", [".#.", "#.#", ".#."], "fixed"),
  plus: definePattern("plus", [".#.", "###", ".#."], "fixed"),
  line: definePattern("line", ["#####"], "quarter-turns"),
  hold: definePattern("hold", ["#.#", "###", "#.#"], "quarter-turns"),
};

const LENIENT_PATTERNS: readonly PatternDef<ShapeId>[] = [
  SHAPE_PATTERNS.triple,
  SHAPE_PATTERNS.cube,
  SHAPE_PATTERNS.plus,
  SHAPE_PATTERNS.line,
  SHAPE_PATTERNS.hold,
];

const STRICT_PATTERNS: readonly PatternDef<ShapeId>[] = [SHAPE_PATTERNS.diamond];

export type ShapeCells = {
  readonly side: number;
  readonly colors: readonly number[];
  readonly obstacles: ReadonlySet<number>;
  readonly invincible: ReadonlySet<number>;
};

type Vacancy = "obstacles-vacant" | "obstacles-occupied";

const fieldOf = (
  { side, colors, obstacles }: ShapeCells,
  ownsColor: (color: number) => boolean,
  vacancy: Vacancy,
): CellField => ({
  width: side,
  height: side,
  isFilled: (point) => ownsColor(colors[keyAt(side, point)] ?? 0),
  isVacant: (point) => {
    const key = keyAt(side, point);
    if (colors[key] !== 0) return false;
    return vacancy === "obstacles-vacant" || !obstacles.has(key);
  },
});

/**
 * @example centerOfMatch({ id: "diamond", origin: { x: 1, y: 2 }, filled: [] }) // => { x: 2, y: 3 }
 */
export const centerOfMatch = ({ origin }: PatternMatch<ShapeId>): UnitPoint => ({
  x: origin.x + 1,
  y: origin.y + 1,
});

export const findShapes = (
  cells: ShapeCells,
  ownsColor: (color: number) => boolean,
): PatternMatch<ShapeId>[] =>
  [
    ...findPatternMatches(fieldOf(cells, ownsColor, "obstacles-vacant"), LENIENT_PATTERNS),
    ...findPatternMatches(fieldOf(cells, ownsColor, "obstacles-occupied"), STRICT_PATTERNS),
  ].filter(({ filled }) => filled.some((point) => !cells.invincible.has(keyAt(cells.side, point))));
