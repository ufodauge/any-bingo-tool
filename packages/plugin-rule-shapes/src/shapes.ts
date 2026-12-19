import {
  definePattern,
  findPatternMatches,
  type CellField,
  type PatternDef,
  type PatternMatch,
} from "@any-bingo/rule-kit/board/patterns.ts";
import type { UnitPoint } from "@any-bingo/rule-kit/board/unitGrid.ts";

import { keyAt } from "#/grid.ts";

export const SHAPE_POINTS: Readonly<Record<ShapeId, number>> = {
  triple: 1,
  cube: 2,
  diamond: 2,
  plus: 3,
  line: 3,
  hold: 2,
};

export const PLUS_TAKES = 2;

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
  findPatternMatches(fieldOf(cells, ownsColor), PATTERNS).filter(({ filled }) =>
    filled.some((point) => !cells.invincible.has(keyAt(cells.side, point))),
  );
