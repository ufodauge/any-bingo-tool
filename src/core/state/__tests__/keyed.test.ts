import { describe, expect, test } from "vite-plus/test";
import * as vb from "valibot";

import { defineKeyedState, keyCountOf, normalizeKeyedRow } from "#/core/state/keyed.ts";
import { createReader, createWriter, type StateSpec } from "#/core/state/spec.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";

const spec = (valueMax: number) =>
  defineKeyedState({ keySpace: "tile", scope: "round", valueMax, palette: true });

const encode = (s: StateSpec<KeyedRows>, rows: KeyedRows): number[] => {
  const w = createWriter();
  s.encode(rows, w);
  return w.bytes;
};

const decode = (s: StateSpec<KeyedRows>, bytes: number[]): KeyedRows => {
  const r = createReader(Uint8Array.from(bytes));
  const rows = s.decode(r);
  expect(r.done).toBe(true);
  return rows;
};

const zeros = (n: number) => Array.from({ length: n }, () => 0);

describe("defineKeyedState の形式", () => {
  test("全て 0 のボードはモード 0、末尾の全て 0 のボードは書かない", () => {
    const s = spec(8);
    expect(encode(s, [])).toEqual([0]);
    expect(encode(s, [zeros(9), zeros(9)])).toEqual([0]);
  });

  test("先頭だけ全て 0 のボードは、後ろのボードの位置が分かるよう書く", () => {
    expect(encode(spec(8), [zeros(4), [0, 0, 5, 0]])).toEqual([2, 0, 4, 2, 4, 1, 2, 5]);
  });

  test("疎は先頭がキーそのもの、以降は前のキーとの差分", () => {
    const s = spec(8);
    const row = zeros(81);
    row[3] = 7;
    row[10] = 1;
    row[80] = 2;
    // 疎: 3 個, (3, 7), (7, 1), (70, 2)。密なら 1 + ceil(81 * 3 / 8) = 32 byte
    expect(encode(s, [row])).toEqual([1, 2, 81, 3, 3, 7, 7, 1, 70, 2]);
    expect(decode(s, encode(s, [row]))).toEqual([row]);
  });

  test("密と疎は短い方、同じなら疎", () => {
    const s = spec(3);
    // 4 キー: 密 = 1 (幅) + ceil(4 * 2 / 8) = 2 byte、疎 = 1 + 2 * 1 = 3 byte (1 個) -> 密
    expect(encode(s, [[0, 0, 0, 1]]).slice(1, 2)).toEqual([1]);
    // 疎 = 1 + 2 = 3 byte、密 = 1 + ceil(8 * 1 / 8) = 2 -> 値 1 だけなら幅 1 bit の密が勝つ
    expect(encode(s, [[0, 0, 0, 0, 0, 0, 0, 1]])[1]).toBe(1);
    // 同じ長さ (疎 3 byte、密 1 + ceil(16 * 2 / 8) = 5) ではなく、疎が短い場合
    const wide = zeros(16);
    wide[15] = 3;
    expect(encode(s, [wide])[1]).toBe(2);
  });

  test("ビット幅は各ボードの実際の最大値で決まる", () => {
    const s = spec(8);
    const board0 = [1, 1, 0, 1, 1, 1, 1, 0];
    const board1 = [8, 7, 0, 1, 2, 3, 4, 5];
    const bytes = encode(s, [board0, board1]);
    expect(bytes).toEqual([
      2,
      // board0: 密 (モード 1, 8 キー, 幅 1, 下位から 1,1,0,1,1,1,1,0)
      1, 8, 1, 0b01111011,
      // board1: 密 (モード 1, 8 キー, 幅 4, 下位 nibble から 8,7 | 0,1 | 2,3 | 4,5)
      1, 8, 4, 0x78, 0x10, 0x32, 0x54,
    ]);
    expect(decode(s, bytes)).toEqual([board0, board1]);
  });

  test("valueMax を超える・整数でない値は書き込み時に 0 へ丸める", () => {
    const s = spec(3);
    const rows = [[1, 4, -1, 1.5, 2, Number.NaN, 3, 0]];
    expect(decode(s, encode(s, rows))).toEqual([[1, 0, 0, 0, 2, 0, 3, 0]]);
  });

  test("往復で行の長さを保つ", () => {
    const s = spec(8);
    for (const length of [1, 9, 81]) {
      const row = zeros(length);
      if (length > 0) row[length - 1] = 8;
      expect(decode(s, encode(s, [row]))).toEqual([row]);
    }
  });

  test("不正な本体は throw する", () => {
    const s = spec(3);
    const bad: Array<[string, number[]]> = [
      ["ボード数が多すぎる", [3]],
      ["未知のモード", [1, 3, 4]],
      ["キー数が多すぎる", [1, 0, 0xff, 0x7f]],
      ["密: 幅 0", [1, 1, 4, 0]],
      ["密: 幅が valueMax の bit 数を超える", [1, 1, 4, 3, 0, 0]],
      ["密: 途中で終わる", [1, 1, 8, 2, 0]],
      ["疎: 個数がキー数より多い", [1, 2, 4, 5]],
      ["疎: キーが範囲外", [1, 2, 4, 1, 4, 1]],
      ["疎: キーが昇順でない (差分 0)", [1, 2, 4, 2, 1, 1, 0, 1]],
      ["疎: 値 0", [1, 2, 4, 1, 0, 0]],
      ["疎: 値が valueMax を超える", [1, 2, 4, 1, 0, 4]],
      ["疎: 途中で終わる", [1, 2, 4, 1, 0]],
    ];
    for (const [label, bytes] of bad) {
      expect(() => decode(s, bytes), label).toThrow();
    }
  });

  test("valueMax が 2 の累乗でないとき、幅いっぱいの値が valueMax を超えれば不正", () => {
    expect(() => decode(spec(5), [1, 1, 2, 3, 6])).toThrow();
  });

  test("密の値が valueMax 以内なら読める", () => {
    expect(decode(spec(3), [1, 1, 4, 2, 0b00000011])).toEqual([[3, 0, 0, 0]]);
  });

  test("schema は読み込んだ結果を検証する", () => {
    const s = spec(3);
    expect(vb.safeParse(s.schema, [[0, 1, 3]]).success).toBe(true);
    expect(vb.safeParse(s.schema, [[4]]).success).toBe(false);
    expect(vb.safeParse(s.schema, [[], [], []]).success).toBe(false);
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
