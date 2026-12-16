import type { UnitPoint } from "#/board/unitGrid.ts";

export type PatternCell = "filled" | "vacant" | "any";

export type Pattern = {
  readonly width: number;
  readonly height: number;
  readonly cells: readonly (readonly PatternCell[])[];
};

export type Orientations = "fixed" | "quarter-turns" | "quarter-turns-and-mirror";

export type PatternDef<Id extends string> = {
  readonly id: Id;
  readonly variants: readonly Pattern[];
};

export type CellField = {
  readonly width: number;
  readonly height: number;
  isFilled(point: UnitPoint): boolean;
  isVacant(point: UnitPoint): boolean;
};

export type PatternMatch<Id extends string> = {
  readonly id: Id;
  readonly origin: UnitPoint;
  readonly filled: readonly UnitPoint[];
};

const CELL_OF_SYMBOL: Readonly<Record<string, PatternCell>> = {
  "#": "filled",
  ".": "vacant",
  "?": "any",
};

/**
 * @example patternOf(["#.", "?#"]).cells // => [["filled", "vacant"], ["any", "filled"]]
 */
export const patternOf = (rows: readonly string[]): Pattern => {
  const cells = rows.map((row) =>
    Array.from(row, (symbol) => {
      const cell = CELL_OF_SYMBOL[symbol];
      if (cell === undefined) throw new Error(`Unknown pattern symbol "${symbol}"`);
      return cell;
    }),
  );
  return { width: cells[0]?.length ?? 0, height: cells.length, cells };
};

const turnedQuarter = ({ cells, width, height }: Pattern): Pattern => ({
  width: height,
  height: width,
  cells: Array.from({ length: width }, (_, y) =>
    Array.from({ length: height }, (_, x) => cells[height - 1 - x]![y]!),
  ),
});

const mirrored = ({ cells, width, height }: Pattern): Pattern => ({
  width,
  height,
  cells: cells.map((row) => [...row].reverse()),
});

const signatureOf = ({ cells }: Pattern): string => cells.map((row) => row.join(",")).join("/");

const quarterTurnsOf = (pattern: Pattern): Pattern[] => {
  const second = turnedQuarter(pattern);
  const third = turnedQuarter(second);
  return [pattern, second, third, turnedQuarter(third)];
};

const variantsOfEach: Readonly<Record<Orientations, (pattern: Pattern) => Pattern[]>> = {
  fixed: (pattern) => [pattern],
  "quarter-turns": quarterTurnsOf,
  "quarter-turns-and-mirror": (pattern) => [
    ...quarterTurnsOf(pattern),
    ...quarterTurnsOf(mirrored(pattern)),
  ],
};

/**
 * @example definePattern("line", ["#####"], "quarter-turns").variants.length // => 2
 * @example definePattern("cube", ["##", "##"], "quarter-turns-and-mirror").variants.length // => 1
 */
export const definePattern = <Id extends string>(
  id: Id,
  rows: readonly string[],
  orientations: Orientations,
): PatternDef<Id> => {
  const variants = variantsOfEach[orientations](patternOf(rows));
  return {
    id,
    variants: [...new Map(variants.map((variant) => [signatureOf(variant), variant])).values()],
  };
};

const cellFits = (cell: PatternCell, point: UnitPoint, field: CellField): boolean => {
  if (cell === "any") return true;
  return cell === "filled" ? field.isFilled(point) : field.isVacant(point);
};

const matchAt = <Id extends string>(
  id: Id,
  variant: Pattern,
  origin: UnitPoint,
  field: CellField,
): PatternMatch<Id> | undefined => {
  const cells = variant.cells.flatMap((row, dy) =>
    row.map((cell, dx) => ({ cell, point: { x: origin.x + dx, y: origin.y + dy } })),
  );
  if (!cells.every(({ cell, point }) => cellFits(cell, point, field))) return undefined;
  return {
    id,
    origin,
    filled: cells.filter(({ cell }) => cell === "filled").map(({ point }) => point),
  };
};

export const findPatternMatches = <Id extends string>(
  field: CellField,
  patterns: readonly PatternDef<Id>[],
): PatternMatch<Id>[] =>
  patterns.flatMap(({ id, variants }) =>
    variants.flatMap((variant) =>
      Array.from({ length: Math.max(0, field.height - variant.height + 1) }, (_, y) =>
        Array.from({ length: Math.max(0, field.width - variant.width + 1) }, (_, x) =>
          matchAt(id, variant, { x, y }, field),
        ),
      )
        .flat()
        .flatMap((match) => match ?? []),
    ),
  );
