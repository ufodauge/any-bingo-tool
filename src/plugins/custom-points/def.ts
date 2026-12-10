// セクション本体 (tag 13):
//   varint   個数, 続けて各値を zigzag (0,-1,1,-2.. -> 0,1,2,3..) した varint
//     末尾の 0 は省いて書く (全て 0 なら個数 0 の 1 byte だけ)
//     個数は CUSTOM_POINTS_COUNT_MAX、値は ±CUSTOM_POINT_MAX までで、
//     それを超える入力は不正として読み込みを失敗させる
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import { CUSTOM_POINTS_COUNT_MAX, CUSTOM_POINT_MAX } from "../../core/state/limits.ts";
import type { StateSpec } from "../../core/state/spec.ts";

const withoutTrailingZeros = (points: readonly number[]): readonly number[] =>
  points.slice(0, points.findLastIndex((point) => point !== 0) + 1);

const isPointInRange = (point: number): boolean =>
  Number.isInteger(point) && Math.abs(point) <= CUSTOM_POINT_MAX;

const state: StateSpec<number[]> = {
  schema: vb.pipe(
    vb.array(
      vb.pipe(
        vb.number(),
        vb.safeInteger(),
        vb.minValue(-CUSTOM_POINT_MAX),
        vb.maxValue(CUSTOM_POINT_MAX),
      ),
    ),
    vb.maxLength(CUSTOM_POINTS_COUNT_MAX),
  ),
  empty: () => [],
  encode: (points, w) => {
    if (points.length > CUSTOM_POINTS_COUNT_MAX) {
      throw new Error("Too many boards");
    }
    for (const point of points) {
      if (!isPointInRange(point)) {
        throw new Error(`Custom point out of range: ${point}`);
      }
    }
    const written = withoutTrailingZeros(points);
    w.varint(written.length);
    for (const point of written) {
      w.zigzag(point);
    }
  },
  decode: (r) => {
    const count = r.varint("customPoints count");
    if (count > CUSTOM_POINTS_COUNT_MAX) {
      throw new Error(`Too many boards: ${count}`);
    }
    return Array.from({ length: count }, () => {
      const value = r.zigzag("customPoint");
      if (Math.abs(value) > CUSTOM_POINT_MAX) {
        throw new Error(`Custom point out of range: ${value}`);
      }
      return value;
    });
  },
  scope: "round",
  reset: (points, boardIndex) =>
    boardIndex === undefined ? [] : points.map((v, i) => (i === boardIndex ? 0 : v)),
};

export const customPointsDef: PluginDef<number[]> = {
  id: "custom-points",
  tag: 13,
  label: "チームの得点",
  state,
};
