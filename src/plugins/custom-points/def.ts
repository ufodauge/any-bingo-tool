// チームの手動得点
//
// セクション本体 (tag 13):
//   varint   個数, 続けて各値を zigzag (0,-1,1,-2.. -> 0,1,2,3..) した varint
//     末尾の 0 は省いて書く (全て 0 なら個数 0 の 1 byte だけ)
//     個数は CUSTOM_POINTS_COUNT_MAX、値は ±CUSTOM_POINT_MAX までで、
//     それを超える入力は不正として読み込みを失敗させる
//
// codec に必要な定義だけを置く (node から読み込まれる)。画面に関わる寄与は index.tsx
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import { CUSTOM_POINTS_COUNT_MAX, CUSTOM_POINT_MAX } from "../../core/state/limits.ts";
import type { StateSpec } from "../../core/state/spec.ts";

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
    for (const v of points) {
      if (!Number.isInteger(v) || Math.abs(v) > CUSTOM_POINT_MAX) {
        throw new Error(`Custom point out of range: ${v}`);
      }
    }
    let length = points.length;
    while (length > 0 && points[length - 1] === 0) length--;
    w.varint(length);
    for (let i = 0; i < length; i++) {
      w.zigzag(points[i]!);
    }
  },
  decode: (r) => {
    const count = r.varint("customPoints count");
    if (count > CUSTOM_POINTS_COUNT_MAX) {
      throw new Error(`Too many boards: ${count}`);
    }
    const points: number[] = [];
    for (let i = 0; i < count; i++) {
      const value = r.zigzag("customPoint");
      if (Math.abs(value) > CUSTOM_POINT_MAX) {
        throw new Error(`Custom point out of range: ${value}`);
      }
      points.push(value);
    }
    return points;
  },
  // 1 回の対戦の記録。シード変更・盤サイズ変更で消える
  scope: "round",
  // 今の挙動を再現する: ボード i のリロールはチーム i の得点を消す (ボードとチームの添字を同一視している癖)
  reset: (points, boardIndex) =>
    boardIndex === undefined ? [] : points.map((v, i) => (i === boardIndex ? 0 : v)),
};

export const customPointsDef: PluginDef<number[]> = {
  id: "custom-points",
  tag: 13,
  label: "チームの得点",
  state,
};
