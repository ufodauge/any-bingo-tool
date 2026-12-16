import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  defineKeyedState,
  keyCountOf,
  normalizeKeyedRow,
  type KeyedRows,
} from "#/core/state/keyed.ts";

const spec = (valueMax: number) =>
  defineKeyedState({ keySpace: "tile", scope: "round", valueMax, palette: true });

const encode = (valueMax: number, rows: KeyedRows): number[] =>
  encodeToBytes(spec(valueMax).codec, rows);

const decode = (valueMax: number, bytes: number[]): KeyedRows =>
  decodeFromBytes(spec(valueMax).codec, Uint8Array.from(bytes));

const zeros = (n: number) => Array.from({ length: n }, () => 0);

describe("defineKeyedState の形式", () => {
  test("全て 0 のボードは種類 0、末尾の全て 0 のボードは書かない", () => {
    expect(encode(8, [])).toEqual([0]);
    expect(encode(8, [zeros(9), zeros(9)])).toEqual([0]);
  });

  test("先頭だけ全て 0 のボードは、後ろのボードの位置が分かるよう書く", () => {
    expect(encode(8, [zeros(4), [0, 0, 5, 0]])).toEqual([2, 0, 4, 4, 4, 64, 1]);
  });

  test("疎は先頭がキーそのもの、以降は前のキーとの差分", () => {
    const row = zeros(81);
    row[3] = 7;
    row[10] = 1;
    row[80] = 2;
    expect(encode(8, [row])).toEqual([1, 1, 81, 3, 3, 6, 7, 0, 70, 1]);
    expect(decode(8, encode(8, [row]))).toEqual([row]);
  });

  test("密と疎は短い方", () => {
    expect(encode(3, [[0, 0, 0, 1]])[1]).toBe(2);
    expect(encode(3, [[0, 0, 0, 0, 0, 0, 0, 1]])[1]).toBe(2);
    const wide = zeros(16);
    wide[15] = 3;
    expect(encode(3, [wide])[1]).toBe(1);
  });

  test("ビット幅は各ボードの実際の最大値で決まり、種類に入る", () => {
    const board0 = [1, 1, 0, 1, 1, 1, 1, 0];
    const board1 = [8, 7, 0, 1, 2, 3, 4, 5];
    const bytes = encode(8, [board0, board1]);
    expect(bytes).toEqual([
      2,
      // board0: 密 (種類 2 = 幅 1, 8 キー, 下位から 1,1,0,1,1,1,1,0)
      2, 8, 0b01111011,
      // board1: 密 (種類 5 = 幅 4, 8 キー, 下位 nibble から 8,7 | 0,1 | 2,3 | 4,5)
      5, 8, 0x78, 0x10, 0x32, 0x54,
    ]);
    expect(decode(8, bytes)).toEqual([board0, board1]);
  });

  test("valueMax を超える・整数でない値は書き込みで throw する", () => {
    for (const value of [4, -1, 1.5, Number.NaN]) {
      expect(() => encode(3, [[1, value, 2]]), String(value)).toThrow();
    }
  });

  test("ボード数・キー数が上限を超えると書き込みで throw する", () => {
    expect(() => encode(3, [[], [], []])).toThrow();
    expect(() => encode(3, [[...zeros(180), 1]])).toThrow();
  });

  test("往復で行の長さを保つ", () => {
    for (const length of [1, 9, 81]) {
      const row = zeros(length);
      if (length > 0) row[length - 1] = 8;
      expect(decode(8, encode(8, [row]))).toEqual([row]);
    }
  });

  test("不正な本体は throw する", () => {
    const bad: Array<[string, number[]]> = [
      ["ボード数が多すぎる", [3]],
      ["未知の種類 (幅が valueMax の bit 数を超える)", [1, 4, 4, 0, 0]],
      ["キー数が多すぎる", [1, 0, 0xff, 0x7f]],
      ["密: 途中で終わる", [1, 3, 8, 0]],
      ["疎: 個数がキー数より多い", [1, 1, 4, 5]],
      ["疎: キーが範囲外", [1, 1, 4, 1, 4, 1]],
      ["疎: キーが昇順でない (差分 0)", [1, 1, 4, 2, 1, 1, 0, 1]],
      ["疎: 値が valueMax を超える", [1, 1, 4, 1, 0, 3]],
      ["疎: 途中で終わる", [1, 1, 4, 1, 0]],
      ["本体の後ろに余りがある", [0, 0]],
    ];
    for (const [label, bytes] of bad) {
      expect(() => decode(3, bytes), label).toThrow();
    }
  });

  test("valueMax が 2 の累乗でないとき、幅いっぱいの値が valueMax を超えれば不正", () => {
    expect(() => decode(5, [1, 4, 2, 6])).toThrow();
  });

  test("密の値が valueMax 以内なら読める", () => {
    expect(decode(3, [1, 3, 4, 0b00000011])).toEqual([[3, 0, 0, 0]]);
  });
});

describe("reset / remapPalette", () => {
  const s = spec(8);

  test("reset は全ボードか指定ボードだけを 0 にする", () => {
    const rows = [
      [1, 2],
      [3, 4],
    ];
    expect(s.reset!(rows, undefined)).toEqual([]);
    expect(s.reset!(rows, 1)).toEqual([
      [1, 2],
      [0, 0],
    ]);
    expect(rows).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  test("remapPalette は 0 を渡さず、結果をそのまま使う", () => {
    const seen: number[] = [];
    const mapped = s.remapPalette!([[0, 1, 2, 3, 3]], (v) => {
      seen.push(v);
      return v === 2 ? 0 : v > 2 ? v - 1 : v;
    });
    expect(mapped).toEqual([[0, 1, 0, 2, 2]]);
    expect(seen).not.toContain(0);
  });

  test("palette: false の状態は remapPalette を持たない", () => {
    expect(defineKeyedState({ keySpace: "edge", scope: "lattice", valueMax: 1 }).remapPalette).toBe(
      undefined,
    );
  });
});

describe("行の長さの正規化", () => {
  test("長さが合えば同じ参照、合わなければ範囲外を捨てて足りない分を 0 にする", () => {
    const rows = [[1, 2, 3], [4]];
    expect(normalizeKeyedRow(rows, 0, 3)).toBe(rows[0]);
    expect(normalizeKeyedRow(rows, 0, 2)).toEqual([1, 2]);
    expect(normalizeKeyedRow(rows, 1, 3)).toEqual([4, 0, 0]);
    expect(normalizeKeyedRow(rows, 5, 2)).toEqual([0, 0]);
  });

  test("キーの数は格子から決まる (辺は 9x9 で 180 本)", () => {
    expect(keyCountOf({ width: 9, height: 9 }, "tile")).toBe(81);
    expect(keyCountOf({ width: 9, height: 9 }, "edge")).toBe(180);
    expect(keyCountOf({ width: 3, height: 4 }, "edge")).toBe(5 * 3 + 4 * 4);
  });
});
