// セクション本体 (tag 20): core/state/keyed.ts の defineKeyedState の形式
//   キーはタイルの anchor (左上の単位マス id、W*H の行)、値は 0=縁どりなし, 1.. = パレットの添字 + 1
//   塗りと同じ形式・同じパレットを共有する (色を消すと remapPalette で番号が詰まる)

import { COLORS_MAX } from "@any-bingo/contract/limits.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "#/core/state/keyed.ts";
import { outlineMessages } from "#/messages/plugins/outline.ts";

export const outlineDef: PluginDef<KeyedRows> = {
  id: "outline",
  tag: 20,
  label: outlineMessages.label,
  state: defineKeyedState({
    keySpace: "tile",
    scope: "tiles",
    valueMax: COLORS_MAX,
    palette: true,
  }),
};
