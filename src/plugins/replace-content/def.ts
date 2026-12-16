import { PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";

// セクション本体 (tag 23): core/state/keyed.ts の defineKeyedState の形式
//   キーはタイルの anchor (左上の単位マス id、W*H の行)、
//   値は 0=差し替えなし, 1.. = アイコンリソースの何番目か + 1 (REPLACE_CONTENT_VALUE_MAX まで)
import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "#/core/state/keyed.ts";
import { replaceContentMessages } from "#/messages/plugins/replace-content.ts";

export const REPLACE_CONTENT_VALUE_MAX = PIECE_ICON_MAX + 1;

export const replaceContentDef: PluginDef<KeyedRows> = {
  id: "replace-content",
  tag: 23,
  label: replaceContentMessages.label,
  state: defineKeyedState({
    keySpace: "tile",
    scope: "round",
    valueMax: REPLACE_CONTENT_VALUE_MAX,
  }),
};
