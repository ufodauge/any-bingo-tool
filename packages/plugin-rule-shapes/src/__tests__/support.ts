import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";

import { keyAt } from "#/grid.ts";
import type { Position, Rules } from "#/settle.ts";
import { emptyShapesState, keysOnBoard, type ShapesState } from "#/state.ts";

export const SIDE = 6;

export const TEAMS: TeamsQuery = { teamCount: 2, colorOwners: [1, 2, 0] };

export const rulesWith = (side = SIDE, seed = 7, iconCount = 0): Rules => ({
  side,
  iconCount,
  teams: TEAMS,
  random: (...salt) => new SplitMix64(salt.reduce((hash, part) => hash * 31 + part + 1, seed)),
});

const padded = (rows: readonly string[], side: number): string[] =>
  Array.from({ length: side }, (_, y) => (rows[y] ?? "").padEnd(side, "."));

const keysOfSymbol = (rows: readonly string[], side: number, symbols: string): number[] =>
  padded(rows, side).flatMap((row, y) =>
    Array.from(row, (symbol, x) =>
      symbols.includes(symbol) ? [keyAt(side, { x, y })] : [],
    ).flat(),
  );

export const positionOf = (
  boards: readonly (readonly string[])[],
  state: Partial<ShapesState> = {},
  side = SIDE,
): Position => ({
  state: {
    ...emptyShapesState(),
    ...state,
    obstacles: boards.map((rows) => keysOfSymbol(rows, side, "x")),
    invincible: boards.map((rows) => keysOfSymbol(rows, side, "i")),
  },
  colors: boards.map((rows, boardIndex) =>
    Array.from({ length: side * side }, (_, key) =>
      keysOfSymbol(rows, side, "#i").includes(key) ? boardIndex + 1 : 0,
    ),
  ),
});

export const drawn = (position: Position, boardIndex: number, side = SIDE): string[] =>
  Array.from({ length: side }, (_, y) =>
    Array.from({ length: side }, (_, x) => {
      const key = keyAt(side, { x, y });
      if (keysOnBoard(position.state.invincible, boardIndex).includes(key)) return "i";
      if (keysOnBoard(position.state.obstacles, boardIndex).includes(key)) return "x";
      return position.colors[boardIndex]?.[key] === 0 ? "." : "#";
    }).join(""),
  );

export const blank = (side = SIDE): string[] =>
  Array.from({ length: side }, () => ".".repeat(side));

export const shown = (rows: readonly string[], side = SIDE): string[] => padded(rows, side);
