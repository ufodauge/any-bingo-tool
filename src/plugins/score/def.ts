// 色ごとの集計 (マス数 / 面積)
//
// セクション本体 (tag 12):
//   byte   集計の単位 (0=count: マス数, 1=size: 面積)
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import type { StateSpec } from "../../core/state/spec.ts";

export const pointsCalculateModeSchema = vb.union([vb.literal("count"), vb.literal("size")]);

export type PointsCalculateMode = vb.InferOutput<typeof pointsCalculateModeSchema>;

const MODES: PointsCalculateMode[] = ["count", "size"];

const state: StateSpec<PointsCalculateMode> = {
  schema: pointsCalculateModeSchema,
  empty: () => "count",
  encode: (mode, w) => w.byte(MODES.indexOf(mode)),
  decode: (r) => {
    const v = r.byte("pointsCalculate");
    const mode = MODES[v];
    if (mode === undefined) {
      throw new Error(`Invalid pointsCalculate: ${v}`);
    }
    return mode;
  },
  // 表示の設定。盤とは独立している
  scope: "persistent",
};

export const scoreDef: PluginDef<PointsCalculateMode> = {
  id: "score",
  tag: 12,
  label: "集計",
  state,
};
