import { describe, expect, test } from "vite-plus/test";

import { computeTargets, targetCandidates } from "#/plugins/fill-actions/cellActions.ts";

const allKeys = [0, 3, 5, 8];
const row = [1, 0, 0, 0, 0, 2, 0, 0, 0];
const params = {
  overwrite: false,
  key: 3,
  row,
  neighbors: [0, 5, 8],
  allKeys,
  color: 1,
};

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
    expect(computeTargets({ ...params, target: "neighbors", count: 1 })).toEqual([8]);
    const picked = computeTargets(
      { ...params, target: "random", overwrite: true, count: 2 },
      () => 0,
    );
    expect(picked).toHaveLength(2);
    expect(new Set(picked).size).toBe(2);
  });
});

describe("ランダムの個数", () => {
  const random = { ...params, target: "random" as const, overwrite: true };

  test("候補が足りなければ全件、0 以下は空", () => {
    expect(computeTargets({ ...random, count: 5 }).toSorted((a, b) => a - b)).toEqual([3, 5, 8]);
    expect(computeTargets({ ...random, count: 0 })).toEqual([]);
  });
});
