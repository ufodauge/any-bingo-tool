// 縁どり (タイルごとのパレット番号)
//
// セクション本体 (tag 20): core/state/keyed.ts の defineKeyedState の形式
//   キーはタイルの anchor (左上の単位マス id、W*H の行)、値は 0=縁どりなし, 1.. = パレットの添字 + 1
//   塗りと同じ形式・同じパレットを共有する (色を消すと remapPalette で番号が詰まる)
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "../../core/state/keyed.ts";
import { COLORS_MAX } from "../../core/state/limits.ts";

export const outlineDef: PluginDef<KeyedRows> = {
  id: "outline",
  tag: 20,
  label: "縁どり",
  state: defineKeyedState({
    keySpace: "tile",
    // 場所に付く属性なので、シードを変えても分割が同じなら残す。
    // 分割が変わる (random 系) とタイルの anchor が別物になるので消す
    scope: "tiles",
    valueMax: COLORS_MAX,
    palette: true,
  }),
};
