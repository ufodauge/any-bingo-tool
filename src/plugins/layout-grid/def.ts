// 通常のマス配置 (size x size の 1x1 タイル)。状態は持たない
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.ts
import type { PluginDef } from "../../core/plugin/definePlugin.ts";

export const layoutGridDef: PluginDef = {
  id: "layout-grid",
  tag: 1,
  label: "通常のマス配置",
  layout: {
    id: "layout-grid",
    label: "通常",
    // タイルはシードに関係なくラスタ順に並ぶ
    seedDependent: false,
    lattice: ({ size }) => ({ width: size, height: size }),
    compute: ({ size }) => ({
      lattice: { width: size, height: size },
      present: new Uint8Array(size * size).fill(1),
      rects: Array.from({ length: size * size }, (_, i) => ({
        x: i % size,
        y: Math.floor(i / size),
        width: 1,
        height: 1,
      })),
      // 中身は size² 個を抽選する (乱数の消費順を保つため)
      contentSlots: size * size,
    }),
  },
};
