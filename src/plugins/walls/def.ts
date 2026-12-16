import { COLORS_MAX } from "@any-bingo/contract/limits.ts";

// セクション本体 (tag 21): core/state/keyed.ts の defineKeyedState の形式
//   キーは辺 id (横の辺 y * W + x (0 <= y <= H)、縦の辺 (H + 1) * W + y * (W + 1) + x (0 <= x <= W)。
//   行の長さは edgeCount = 2 * W * H + W + H、9x9 で 180)、
//   値は 0=壁なし, 1.. = パレットの添字 + 1。塗り・縁どりと同じ形式・同じパレットを共有する
//   (色を消すと remapPalette で番号が詰まる)。タイルの内部に入った辺のデータも残し、描かないだけにする
import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "#/core/state/keyed.ts";
import { wallsMessages } from "#/messages/plugins/walls.ts";

export const wallsDef: PluginDef<KeyedRows> = {
  id: "walls",
  tag: 21,
  label: wallsMessages.label,
  state: defineKeyedState({
    keySpace: "edge",
    scope: "lattice",
    valueMax: COLORS_MAX,
    palette: true,
  }),
};
