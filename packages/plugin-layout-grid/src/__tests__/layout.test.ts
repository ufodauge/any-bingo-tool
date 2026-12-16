import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { describe, expect, test } from "vite-plus/test";

import { layoutGridPlugin } from "#/plugin.ts";

const layout = layoutGridPlugin.layout!;
const compute = (size: number) =>
  layout.compute({ options: undefined, size, boardIndex: 0, rng: new SplitMix64(1) });

describe("通常のマス配置", () => {
  test("slot は配置で、tag は 1、既定で有効", () => {
    expect(layoutGridPlugin.slot).toBe("layout");
    expect(layoutGridPlugin.tag).toBe(1);
    expect(layoutGridPlugin.enabledByDefault).toBe(true);
  });

  test("乱数に依存せず、格子の大きさは盤面の大きさそのもの", () => {
    expect(layout.seedDependent).toBe(false);
    expect(layout.lattice({ options: undefined, size: 5 })).toEqual({ width: 5, height: 5 });
  });

  test("全部の単位マスが 1x1 のタイルになり、ラスタ順に並ぶ", () => {
    const result = compute(3);
    expect(result.lattice).toEqual({ width: 3, height: 3 });
    expect(result.contentSlots).toBe(9);
    expect([...result.present]).toEqual(Array.from({ length: 9 }, () => 1));
    expect(result.rects).toHaveLength(9);
    expect(result.rects[0]).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(result.rects[4]).toEqual({ x: 1, y: 1, width: 1, height: 1 });
    expect(result.rects[8]).toEqual({ x: 2, y: 2, width: 1, height: 1 });
  });
});
