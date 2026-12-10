// セクション本体 (tag 12):
//   byte   集計の単位 (0=count: マス数, 1=size: 面積)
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
  scope: "persistent",
};

export const scoreDef: PluginDef<PointsCalculateMode> = {
  id: "score",
  tag: 12,
  label: "集計",
  requires: ["fill"],
  state,
};
