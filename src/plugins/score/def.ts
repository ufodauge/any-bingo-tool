import { enumOf } from "@any-bingo/contract/codec/codec.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { scoreMessages } from "#/messages/plugins/score.ts";

export type PointsCalculateMode = "count" | "size";

export const scoreDef: PluginDef<PointsCalculateMode> = {
  id: "score",
  tag: 12,
  label: scoreMessages.label,
  requires: ["fill"],
  state: {
    codec: enumOf<PointsCalculateMode>(["count", "size"]),
    empty: () => "count",
    scope: "persistent",
  },
};
