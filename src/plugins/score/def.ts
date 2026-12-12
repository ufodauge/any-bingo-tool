import { enumOf } from "#/core/codec/codec.ts";
import type { PluginDef } from "#/core/plugin/definePlugin.ts";

export type PointsCalculateMode = "count" | "size";

export const scoreDef: PluginDef<PointsCalculateMode> = {
  id: "score",
  tag: 12,
  label: "集計",
  requires: ["fill"],
  state: {
    codec: enumOf<PointsCalculateMode>(["count", "size"]),
    empty: () => "count",
    scope: "persistent",
  },
};
