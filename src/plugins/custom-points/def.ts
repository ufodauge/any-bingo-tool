import { int, list } from "@any-bingo/contract/codec/codec.ts";
import { CUSTOM_POINTS_COUNT_MAX, CUSTOM_POINT_MAX } from "@any-bingo/contract/limits.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { customPointsMessages } from "#/messages/plugins/custom-points.ts";

const isZero = (point: number): boolean => point === 0;

export const customPointsDef: PluginDef<number[]> = {
  id: "custom-points",
  tag: 13,
  label: customPointsMessages.label,
  state: {
    codec: list(int({ max: CUSTOM_POINT_MAX }), {
      max: CUSTOM_POINTS_COUNT_MAX,
      omitTrailing: isZero,
    }),
    empty: () => [],
    scope: "round",
    reset: (points, boardIndex) =>
      boardIndex === undefined ? [] : points.map((v, i) => (i === boardIndex ? 0 : v)),
  },
};
