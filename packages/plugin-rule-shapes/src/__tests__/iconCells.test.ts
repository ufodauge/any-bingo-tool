import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  hasIconCell,
  iconCellsCodec,
  pickIconCells,
  shownCellCountOf,
  storedCellCountOf,
} from "#/iconCells.ts";

const KEYS = Array.from({ length: 9 }, (_, key) => key);
const draw = (count: number, seed = 3, iconCount = 5) =>
  pickIconCells({ iconCount, keys: KEYS, count, random: new SplitMix64(seed) });

describe("アイコンとマスの抽選", () => {
  test("数だけ違うマスを選び、アイコンは範囲に収まる", () => {
    const picked = draw(4);
    expect(new Set(picked?.keys).size).toBe(4);
    expect(picked?.keys.every((key) => KEYS.includes(key))).toBe(true);
    expect(picked?.icon).toBeLessThan(5);
  });

  test("マスの並びは昇順", () => {
    const keys = draw(5)?.keys ?? [];
    expect(keys).toEqual(keys.toSorted((a, b) => a - b));
  });

  test("数がマス数以上なら全マス", () => {
    expect(draw(KEYS.length)?.keys).toEqual(KEYS);
    expect(draw(MARK_CELLS_MAX)?.keys).toEqual(KEYS);
  });

  test("同じ乱数なら同じ結果で、種を変えると選びが変わりうる", () => {
    expect(draw(3)).toEqual(draw(3));
    const variants = new Set(
      Array.from({ length: 20 }, (_, seed) => JSON.stringify(draw(3, seed))),
    );
    expect(variants.size).toBeGreaterThan(1);
  });

  test("アイコンかマスが無いときは選ばない", () => {
    expect(draw(3, 3, 0)).toBeUndefined();
    expect(
      pickIconCells({ iconCount: 3, keys: [], count: 1, random: new SplitMix64(1) }),
    ).toBeUndefined();
  });
});

describe("同一にするマス数の保存と表示", () => {
  test("マス数以上は上限で保存し、盤面を大きくしても全マスのまま", () => {
    expect(storedCellCountOf(9, 9)).toBe(MARK_CELLS_MAX);
    expect(storedCellCountOf(20, 9)).toBe(MARK_CELLS_MAX);
    expect(storedCellCountOf(4, 9)).toBe(4);
    expect(storedCellCountOf(0, 9)).toBe(1);
  });

  test("表示はマス数を超えない", () => {
    expect(shownCellCountOf(MARK_CELLS_MAX, 36)).toBe(36);
    expect(shownCellCountOf(4, 36)).toBe(4);
  });
});

describe("アイコンとマスの形式", () => {
  test("バイト列に書いて読むと同じになり、マスの位置を引ける", () => {
    const value = { icon: 7, keys: [1, 4, 80] };
    const bytes = Uint8Array.from(encodeToBytes(iconCellsCodec, value));
    expect(decodeFromBytes(iconCellsCodec, bytes)).toEqual(value);
    expect(hasIconCell(value, 4)).toBe(true);
    expect(hasIconCell(value, 5)).toBe(false);
  });
});
