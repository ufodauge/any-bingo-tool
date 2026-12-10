// core のテスト用プラグイン。core は plugins / app を import できないので、ここで最小のものを定義する
import * as vb from "valibot";

import { definePlugin, erasePlugin } from "../../plugin/definePlugin";
import { defineKeyedState } from "../keyed";
import type { StateSpec } from "../spec";
import { createDefaultGameStatus, type GameStatus } from "../status";

export const TAG_TILE = 5;
export const TAG_EDGE = 6;
export const TAG_NUM = 7;

export const tilePlugin = definePlugin({
  id: "test-tile",
  tag: TAG_TILE,
  label: "tile",
  state: defineKeyedState({ keySpace: "tile", scope: "round", valueMax: 3, palette: true }),
});

export const edgePlugin = definePlugin({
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
  schema: vb.pipe(vb.number(), vb.integer(), vb.minValue(0), vb.maxValue(9)),
  empty: () => 0,
  encode: (n, w) => w.byte(n),
  decode: (r) => {
    const n = r.byte("num");
    if (n > 9) throw new Error("out of range");
    return n;
  },
  scope: "persistent",
};

export const numPlugin = definePlugin<number>({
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
