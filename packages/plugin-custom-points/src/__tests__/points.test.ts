import { CUSTOM_POINT_MAX } from "@any-bingo/contract/limits.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { customPointsPlugin, customPointsState } from "#/plugin.ts";
import { pointAt, updatePointAt } from "#/points.ts";

const TAG = 13;

const contextWith = (points: number[]) =>
  createHarness({
    plugins: [erasePlugin(customPointsPlugin)],
    sections: { [TAG]: points },
  }).contextFor(customPointsPlugin);

const handle = (
  points: number[],
  intent: Parameters<NonNullable<typeof customPointsPlugin.handleIntent>>[1],
) => customPointsPlugin.handleIntent?.(contextWith(points), intent, { kind: "none" });

describe("updatePointAt", () => {
  test("指定したチームだけを書き換え、足りない分は 0 で埋める", () => {
    expect(updatePointAt([], 2, (v) => v + 1)).toEqual([0, 0, 1]);
    expect(updatePointAt([3, 4], 0, (v) => v - 5)).toEqual([-2, 4]);
  });

  test("上限・下限に丸める", () => {
    expect(updatePointAt([CUSTOM_POINT_MAX], 0, (v) => v + 1)).toEqual([CUSTOM_POINT_MAX]);
    expect(updatePointAt([-CUSTOM_POINT_MAX], 0, (v) => v - 1)).toEqual([-CUSTOM_POINT_MAX]);
  });

  test("pointAt は無いチームを 0 とする", () => {
    expect(pointAt([5], 1)).toBe(0);
  });
});

describe("チームの欄", () => {
  test("チームの点数を数で出し、減らす・増やす・リセットの 3 つのボタンを持つ", () => {
    const [group] = customPointsPlugin.views?.teamColumn?.(contextWith([0, 7]), 1) ?? [];
    expect(group).toMatchObject({
      kind: "group",
      children: [
        { kind: "button", icon: "minus", intent: { kind: "step", teamIndex: 1, delta: -1 } },
        { kind: "counter", value: 7 },
        { kind: "button", icon: "plus", intent: { kind: "step", teamIndex: 1, delta: 1 } },
        { kind: "button", icon: "refresh-cw", intent: { kind: "reset", teamIndex: 1 } },
      ],
    });
  });

  test("点数のないチームは 0 を出す", () => {
    const [group] = customPointsPlugin.views?.teamColumn?.(contextWith([]), 2) ?? [];
    expect(group).toMatchObject({ children: [{}, { kind: "counter", value: 0 }, {}, {}] });
  });
});

describe("意図", () => {
  test("増減は該当チームの点数だけを書き換える", () => {
    expect(handle([1, 2], { kind: "step", teamIndex: 1, delta: 1 })).toEqual([
      { kind: "set-state", value: [1, 3] },
    ]);
    expect(handle([1, 2], { kind: "step", teamIndex: 0, delta: -1 })).toEqual([
      { kind: "set-state", value: [0, 2] },
    ]);
  });

  test("リセットは該当チームを 0 に戻す", () => {
    expect(handle([4, 5], { kind: "reset", teamIndex: 0 })).toEqual([
      { kind: "set-state", value: [0, 5] },
    ]);
  });

  test("点数を持てる範囲の外のチームは無視する", () => {
    expect(handle([], { kind: "step", teamIndex: 4, delta: 1 })).toEqual([]);
    expect(handle([], { kind: "step", teamIndex: -1, delta: 1 })).toEqual([]);
  });
});

describe("状態", () => {
  test("盤面を指定したリセットは、その盤面と同じ番号のチームだけ 0 にする", () => {
    expect(customPointsState.reset?.([1, 2, 3], { kind: "board", index: 1 })).toEqual([1, 0, 3]);
  });

  test("全盤面のリセットは空に戻す", () => {
    expect(customPointsState.reset?.([1, 2], { kind: "all" })).toEqual([]);
  });

  test("空のときの形は空の配列", () => {
    expect(customPointsState.empty()).toEqual([]);
  });
});
