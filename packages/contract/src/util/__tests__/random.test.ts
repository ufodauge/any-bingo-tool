import { describe, expect, test } from "vite-plus/test";

import { shuffleArray, shuffleArrayWith, SplitMix64 } from "#/util/random.ts";

const permutationsOf = (n: number): number =>
  Array.from({ length: n }, (_, i) => i + 1).reduce((product, k) => product * k, 1);

const shuffleCounts = (n: number, trials: number): Map<string, number> => {
  const rand = new SplitMix64(11);
  const items = Array.from({ length: n }, (_, i) => i);
  const counts = new Map<string, number>();
  for (let t = 0; t < trials; t++) {
    const key = shuffleArrayWith(items, rand).join(",");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};

describe("SplitMix64", () => {
  test("同じシードなら同じ列を返す", () => {
    const a = new SplitMix64(42);
    const b = new SplitMix64(42);
    expect(Array.from({ length: 8 }, () => a.next())).toEqual(
      Array.from({ length: 8 }, () => b.next()),
    );
  });

  test("値は 0 以上 1 未満に収まり、区間に偏らない", () => {
    const rand = new SplitMix64(7);
    const buckets = Array.from({ length: 10 }, () => 0);
    const trials = 100_000;
    for (let i = 0; i < trials; i++) {
      const value = rand.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      buckets[Math.floor(value * buckets.length)]! += 1;
    }
    for (const count of buckets) expect(count / trials).toBeCloseTo(1 / buckets.length, 2);
  });

  test("整数は下限を含み上限を含まない範囲に収まり、その全てが出る", () => {
    const rand = new SplitMix64(3);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const value = rand.nextInt(2, 6);
      expect(value).toBeGreaterThanOrEqual(2);
      expect(value).toBeLessThan(6);
      seen.add(value);
    }
    expect([...seen].toSorted((a, b) => a - b)).toEqual([2, 3, 4, 5]);
  });
});

describe("shuffleArrayWith", () => {
  test("要素を増やしも減らしもしない", () => {
    const items = ["a", "b", "c", "d", "e"];
    expect(shuffleArray(items, 1).toSorted()).toEqual(items);
  });

  test("全ての並びが出て、どの並びも同じくらい出る", () => {
    for (const n of [3, 4]) {
      const trials = 48_000;
      const counts = shuffleCounts(n, trials);
      expect(counts.size).toBe(permutationsOf(n));
      for (const count of counts.values()) {
        expect(count / trials).toBeCloseTo(1 / permutationsOf(n), 2);
      }
    }
  });

  test("元の位置に残る要素がある並びも出る", () => {
    const counts = shuffleCounts(5, 1000);
    const keepsAny = [...counts.keys()].some((key) =>
      key.split(",").some((value, index) => Number(value) === index),
    );
    expect(keepsAny).toBe(true);
  });
});
