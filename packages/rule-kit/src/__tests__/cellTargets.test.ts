import { describe, expect, test } from "vite-plus/test";

import {
  cellTargetPrefsLocal,
  computeTargets,
  countFromInput,
  countRangeOf,
  targetCandidates,
} from "#/cellTargets.ts";

const allKeys = [0, 3, 5, 8];
const row = [1, 0, 0, 0, 0, 2, 0, 0, 0];
const params = {
  overwrite: false,
  key: 3,
  row,
  empty: 0,
  value: 1,
  neighbors: [0, 5, 8],
  allKeys,
};
const FIRST = () => 0;

describe("targetCandidates", () => {
  test("自マスのみ: 未塗りなら対象、塗り済みは上書きするときだけ", () => {
    expect(targetCandidates({ ...params, target: "self" })).toEqual([3]);
    expect(targetCandidates({ ...params, target: "self", key: 0 })).toEqual([]);
    expect(targetCandidates({ ...params, target: "self", key: 0, overwrite: true })).toEqual([0]);
  });

  test("上下左右: 未塗りの隣だけ / 上書きなら全部", () => {
    expect(targetCandidates({ ...params, target: "neighbors" })).toEqual([8]);
    expect(targetCandidates({ ...params, target: "neighbors", overwrite: true })).toEqual([
      0, 5, 8,
    ]);
  });

  test("ランダムの母集団は盤にあるタイルだけ (タイルの無いキーが row に混ざっても候補にならない) で、上書きは今の色と違うタイルが対象", () => {
    expect(targetCandidates({ ...params, target: "random" })).toEqual([3, 8]);
    expect(targetCandidates({ ...params, target: "random", overwrite: true })).toEqual([3, 5, 8]);
  });
});

describe("computeTargets", () => {
  test("ランダム以外は候補そのまま、ランダムは count 個に絞る", () => {
    expect(computeTargets({ ...params, target: "neighbors", count: 1 }, FIRST)).toEqual([8]);
    const picked = computeTargets(
      { ...params, target: "random", overwrite: true, count: 2 },
      FIRST,
    );
    expect(picked).toHaveLength(2);
    expect(new Set(picked).size).toBe(2);
  });

  test("ランダムは候補が足りなければ全件、0 以下は空", () => {
    const random = { ...params, target: "random" as const, overwrite: true };
    expect(computeTargets({ ...random, count: 5 }, FIRST).toSorted((a, b) => a - b)).toEqual([
      3, 5, 8,
    ]);
    expect(computeTargets({ ...random, count: 0 }, FIRST)).toEqual([]);
  });
});

describe("空の値", () => {
  test("空とする値は呼び出し側が決める", () => {
    const other = { ...params, empty: 9, row: [9, 9, 9, 4, 9, 9, 9, 9, 9] };
    expect(targetCandidates({ ...other, target: "self" })).toEqual([]);
    expect(targetCandidates({ ...other, target: "neighbors" })).toEqual([0, 5, 8]);
  });
});

describe("個数", () => {
  test("入力は整数に切り捨て、1 未満や数でないときは 1 にする", () => {
    expect(countFromInput({ kind: "number", value: 4.7 })).toBe(4);
    expect(countFromInput({ kind: "number", value: -2 })).toBe(1);
    expect(countFromInput({ kind: "none" })).toBe(1);
  });

  test("上限は候補の数で、候補がなくても 1", () => {
    expect(countRangeOf(20, 9)).toEqual({ value: 9, min: 1, max: 9 });
    expect(countRangeOf(3, 0)).toEqual({ value: 1, min: 1, max: 1 });
  });
});

describe("メニューの設定", () => {
  test("端末に残さず、自分の形だけを受け入れる", () => {
    const prefs = cellTargetPrefsLocal.empty();
    expect(cellTargetPrefsLocal.persistence).toBe("session");
    expect(cellTargetPrefsLocal.accept(prefs)).toEqual(prefs);
    expect(cellTargetPrefsLocal.accept({ ...prefs, target: "x" })).toBeUndefined();
    expect(cellTargetPrefsLocal.accept({ ...prefs, count: 0 })).toBeUndefined();
  });
});
