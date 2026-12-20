import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import type { Op } from "@any-bingo/contract/op.ts";
import { definePlugin, erasePlugin, provide } from "@any-bingo/contract/plugin.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";

import { keyAt } from "#/grid.ts";
import { shapesPlugin } from "#/plugin.ts";
import type { Position, Rules } from "#/position.ts";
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

export const PAINT_TAG = 10;
export const SHAPES_TAG = 32;

export const paintStub = definePlugin<{ readonly state: KeyedRows }>({
  id: "paint-stub",
  tag: PAINT_TAG,
  label: "paint",
  icon: "paint-bucket",
  state: keyedRowsState({ keySpace: "tile", lifetime: "round", valueMax: COLORS_MAX }),
  provides: [provide({ port: tileColorPort, query: (rows) => rows, apply: (rows) => rows })],
});

export const rowWith = (painted: Readonly<Record<number, number>>): number[] =>
  Array.from({ length: SIDE * SIDE }, (_, key) => painted[key] ?? 0);

export const contextWith = (
  state: Partial<ShapesState> = {},
  paint: number[][] = [],
  icons = iconsNamed([]),
) =>
  createHarness({
    icons,
    plugins: [erasePlugin(paintStub), erasePlugin(shapesPlugin)],
    boards: gridBoards({ size: SIDE, count: 2, perBoardSeed: true }),
    sections: {
      [PAINT_TAG]: paint,
      [SHAPES_TAG]: { ...emptyShapesState(), ...state },
    },
  }).contextFor(shapesPlugin);

export const unitTile = (key: number): Tile => ({
  key,
  x: key % SIDE,
  y: Math.floor(key / SIDE),
  width: 1,
  height: 1,
});

export const placeTool = shapesPlugin.tools![0]!;

export const click = (ctx: ReturnType<typeof contextWith>, boardIndex: number, key: number) =>
  placeTool.click!(ctx, { kind: "tile", boardIndex, key });

export const declared = (winner: number, draft: ShapesState["turn"]["draft"] = []) => ({
  turn: { completedRounds: 0, stage: 0, winner, draft },
});

export const setStateOf = (ops: readonly Op[]) =>
  ops.find((op) => op.kind === "set-state")?.value as ShapesState;

export const paintCommandsOf = (ops: readonly Op[]) =>
  ops.flatMap((op) => (op.kind === "command" && op.port === tileColorPort.id ? [op.command] : []));

export const markOf = (ctx: ReturnType<typeof contextWith>, boardIndex: number, key: number) =>
  shapesPlugin.decorateTile?.(ctx, { boardIndex, tile: unitTile(key), tileIndex: key })?.marks;

export const settingNodesOf = <I>(nodes: readonly ViewNode<I>[]): ViewNode<I>[] =>
  nodes.flatMap((node) =>
    node.kind === "group" || node.kind === "disclosure"
      ? [node, ...settingNodesOf(node.children)]
      : [node],
  );
