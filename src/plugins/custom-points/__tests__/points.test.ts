import { CUSTOM_POINT_MAX } from "@any-bingo/contract/limits.ts";
import { describe, expect, test } from "vite-plus/test";

import { pointAt, updatePointAt } from "#/plugins/custom-points/points.ts";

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
