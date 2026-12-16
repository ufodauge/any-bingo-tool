import { uint } from "@any-bingo/contract/codec/codec.ts";

import { definePlugin, erasePlugin } from "#/core/plugin/definePlugin.ts";
import { defineKeyedState } from "#/core/state/keyed.ts";
import type { StateSpec } from "#/core/state/spec.ts";
import { createDefaultGameStatus, type GameStatus } from "#/core/state/status.ts";

export const TAG_TILE = 5;
export const TAG_EDGE = 6;
export const TAG_NUM = 7;

export const tilePlugin = definePlugin({
  id: "test-tile",
  tag: TAG_TILE,
  label: "tile",
  state: defineKeyedState({ keySpace: "tile", scope: "round", valueMax: 3, palette: true }),
});

const edgePlugin = definePlugin({
  id: "test-edge",
  tag: TAG_EDGE,
  label: "edge",
  state: defineKeyedState({
    keySpace: "edge",
    scope: "lattice",
    valueMax: 8,
    palette: true,
    coalesce: true,
  }),
});

const numState: StateSpec<number> = {
  codec: uint({ max: 9 }),
  empty: () => 0,
  scope: "persistent",
};

const numPlugin = definePlugin<number>({
  id: "test-num",
  tag: TAG_NUM,
  label: "num",
  state: numState,
});

export const testPlugins = [
  erasePlugin(tilePlugin),
  erasePlugin(edgePlugin),
  erasePlugin(numPlugin),
];

export const baseStatus = (): GameStatus => {
  const status = createDefaultGameStatus(1);
  status.core.seed = 123;
  return status;
};
