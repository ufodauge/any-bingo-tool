// 塗り (タイルごとのパレット番号)
//
// セクション本体 (tag 10): core/state/keyed.ts の defineKeyedState の形式
//   キーはタイルの anchor (左上の単位マス id、W*H の行)、値は 0=未塗り, 1.. = パレットの添字 + 1
//   旧 marks のように「セルの並び順」ではないので、レイアウトを変えてもタイルの並び順に影響されない
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "../../core/state/keyed.ts";
import { COLORS_MAX } from "../../core/state/limits.ts";

export const fillDef: PluginDef<KeyedRows> = {
  id: "fill",
  tag: 10,
  label: "塗り",
  state: defineKeyedState({
    keySpace: "tile",
    // 1 回の対戦の記録。シード変更・盤サイズ変更で消える
    scope: "round",
    valueMax: COLORS_MAX,
    palette: true,
  }),
};
