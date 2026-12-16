import type { TileKey } from "@any-bingo/contract/topology/topology.ts";

export type LineKind = "row" | "column" | "diagonal" | "anti-diagonal";

export type BoardLine = { readonly kind: LineKind; readonly keys: readonly TileKey[] };

const indices = (side: number): number[] => Array.from({ length: side }, (_, i) => i);

/**
 * @example linesOfSquare(3).length // => 8
 * @example linesOfSquare(3).find((line) => line.kind === "diagonal")?.keys // => [0, 4, 8]
 * @example linesOfSquare(3).find((line) => line.kind === "anti-diagonal")?.keys // => [2, 4, 6]
 */
export const linesOfSquare = (side: number): BoardLine[] => [
  ...indices(side).map((y): BoardLine => ({
    kind: "row",
    keys: indices(side).map((x) => x + y * side),
  })),
  ...indices(side).map((x): BoardLine => ({
    kind: "column",
    keys: indices(side).map((y) => x + y * side),
  })),
  { kind: "diagonal", keys: indices(side).map((i) => i + i * side) },
  { kind: "anti-diagonal", keys: indices(side).map((i) => side - 1 - i + i * side) },
];

export const completedLines = (
  lines: readonly BoardLine[],
  isOwned: (key: TileKey) => boolean,
): BoardLine[] => lines.filter((line) => line.keys.every(isOwned));

export const keysOfLines = (lines: readonly BoardLine[]): Set<TileKey> =>
  new Set(lines.flatMap((line) => line.keys));
