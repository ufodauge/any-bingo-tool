// セクション本体 (tag 10): core/state/keyed.ts の defineKeyedState の形式
//   キーはタイルの anchor (左上の単位マス id、W*H の行)、値は 0=未塗り, 1.. = パレットの添字 + 1

import { COLORS_MAX } from "@any-bingo/contract/limits.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "#/core/state/keyed.ts";
import { fillMessages } from "#/messages/plugins/fill.ts";

export const fillDef: PluginDef<KeyedRows> = {
  id: "fill",
  tag: 10,
  label: fillMessages.label,
  enabledByDefault: true,
  state: defineKeyedState({
    keySpace: "tile",
    scope: "round",
    valueMax: COLORS_MAX,
    palette: true,
  }),
};
