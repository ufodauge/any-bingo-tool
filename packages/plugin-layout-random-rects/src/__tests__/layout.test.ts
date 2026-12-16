import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { buildTopology } from "@any-bingo/contract/topology/topology.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { describe, expect, test } from "vite-plus/test";

import { layoutRandomRectsPlugin, randomRectsState } from "#/plugin.ts";

const layout = layoutRandomRectsPlugin.layout!;
const compute = (squareOnly: boolean, size: number, seed: number) =>
  layout.compute({ options: { squareOnly }, size, boardIndex: 0, rng: new SplitMix64(seed) });

describe("可変サイズのマスの設定", () => {
  test("tag は 2、slot は配置。既定は正方形のみ", () => {
    expect(layoutRandomRectsPlugin.tag).toBe(2);
    expect(layoutRandomRectsPlugin.slot).toBe("layout");
    expect(randomRectsState.empty()).toEqual({ squareOnly: true });
  });

  test("正方形のみの設定の往復 (1 byte)", () => {
    for (const squareOnly of [true, false]) {
      const bytes = encodeToBytes(randomRectsState.codec, { squareOnly });
      expect(bytes).toHaveLength(1);
      expect(decodeFromBytes(randomRectsState.codec, Uint8Array.from(bytes))).toEqual({
        squareOnly,
      });
    }
  });
});

describe("可変サイズのマスの配置", () => {
  test("乱数に依存する", () => {
    expect(layout.seedDependent).toBe(true);
  });

  test("同じ種なら同じ配置、種が違えば (ほとんどの場合) 違う配置", () => {
    expect(compute(false, 7, 5)).toEqual(compute(false, 7, 5));
    const rectsOf = (seed: number) => JSON.stringify(compute(false, 7, seed).rects);
    expect(new Set([1, 2, 3, 4, 5, 6].map(rectsOf)).size).toBeGreaterThan(1);
  });

  test("正方形のみなら、すべてのタイルが正方形で、辺は 3 以下", () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const { width, height } of compute(true, 7, seed).rects) {
        expect(width).toBe(height);
        expect(width).toBeLessThanOrEqual(3);
      }
    }
  });

  test("タイルは重ならず、格子の全体を覆い、トポロジーを組み立てられる", () => {
    for (const squareOnly of [true, false]) {
      for (let seed = 1; seed <= 30; seed++) {
        const { lattice, present, rects, contentSlots } = compute(squareOnly, 6, seed);
        expect(rects.reduce((sum, r) => sum + r.width * r.height, 0)).toBe(36);
        expect(contentSlots).toBe(36);
        expect(() => buildTopology(lattice, present, rects), `seed ${seed}`).not.toThrow();
      }
    }
  });
});
