// 壁 (マスとマスの間・盤の外周に引く線。辺ごとのパレット番号)
//
// セクション本体 (tag 21): core/state/keyed.ts の defineKeyedState の形式
//   キーは辺 id (横の辺 y * W + x (0 <= y <= H)、縦の辺 (H + 1) * W + y * (W + 1) + x (0 <= x <= W)。
//   行の長さは edgeCount = 2 * W * H + W + H、9x9 で 180)、
//   値は 0=壁なし, 1.. = パレットの添字 + 1。塗り・縁どりと同じ形式・同じパレットを共有する
//   (色を消すと remapPalette で番号が詰まる)。タイルの内部に入った辺のデータも残し、描かないだけにする
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import { defineKeyedState, type KeyedRows } from "../../core/state/keyed.ts";
import { COLORS_MAX } from "../../core/state/limits.ts";

export const wallsDef: PluginDef<KeyedRows> = {
  id: "walls",
  tag: 21,
  label: "壁",
  state: defineKeyedState({
    keySpace: "edge",
    // 辺の番号は格子だけで決まり、分割 (シード) には依存しない。
    // シードを変えても残し、盤サイズ・レイアウトの変更 (辺の番号が別物になる) では消す
    scope: "lattice",
    valueMax: COLORS_MAX,
    palette: true,
  }),
};
