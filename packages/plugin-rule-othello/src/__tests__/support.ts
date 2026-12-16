import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { definePlugin, erasePlugin, provide } from "@any-bingo/contract/plugin.ts";
import type { BoardsQuery } from "@any-bingo/contract/ports/board.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { emptyTurnState, type TurnState } from "@any-bingo/rule-kit/turn/state.ts";

import { othelloPlugin } from "#/plugin.ts";
import type { OthelloState } from "#/state.ts";

export const PAINT_TAG = 10;
export const OTHELLO_TAG = 31;

const paintProviderStub = definePlugin<{ readonly state: KeyedRows }>({
  id: "paint-stub",
  tag: PAINT_TAG,
  label: "stub",
  icon: "paint-bucket",
  state: keyedRowsState({ keySpace: "tile", lifetime: "round", valueMax: COLORS_MAX }),
  provides: [provide({ port: tileColorPort, query: (rows) => rows, apply: (rows) => rows })],
});

export const unitTile = (side: number, key: number): Tile => ({
  key,
  x: key % side,
  y: Math.floor(key / side),
  width: 1,
  height: 1,
});

export const paintOf = (side: number, painted: Readonly<Record<number, number>>): number[] =>
  Array.from({ length: side * side }, (_, key) => painted[key] ?? 0);

export const stateOf = (
  turn: Partial<TurnState> = {},
  enforcement: OthelloState["enforcement"] = "hint",
): OthelloState => ({ turn: { ...emptyTurnState(), ...turn }, enforcement });

export type Scene = {
  readonly side?: number;
  readonly boards?: BoardsQuery;
  readonly painted?: Readonly<Record<number, number>>;
  readonly state?: OthelloState;
};

export const contextOf = ({ side = 5, boards, painted = {}, state = stateOf() }: Scene) =>
  createHarness({
    plugins: [erasePlugin(paintProviderStub), erasePlugin(othelloPlugin)],
    boards: boards ?? gridBoards({ size: side }),
    sections: { [PAINT_TAG]: [paintOf(side, painted)], [OTHELLO_TAG]: state },
  }).contextFor(othelloPlugin);

export const placeTool = () => {
  const tool = othelloPlugin.tools?.find(({ id }) => id === "place");
  if (tool === undefined) throw new Error("place tool is missing");
  return tool;
};

export const tileTarget = (key: number) => ({ kind: "tile", boardIndex: 0, key }) as const;
