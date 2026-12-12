import { int, list } from "#/core/codec/codec.ts";
import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { CUSTOM_POINTS_COUNT_MAX, CUSTOM_POINT_MAX } from "#/core/state/limits.ts";

const isZero = (point: number): boolean => point === 0;

export const customPointsDef: PluginDef<number[]> = {
  id: "custom-points",
  tag: 13,
  label: "チームの得点",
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
