import { describe, expect, test } from "vite-plus/test";

import {
  bitArray,
  bitBool,
  bitEnum,
  bitStruct,
  bitUint,
  bool,
  decodeFromBytes,
  encodeToBytes,
  enumOf,
  int,
  list,
  merge,
  refine,
  restBytes,
  struct,
  uint,
  withTail,
  type Codec,
} from "#/core/codec/codec.ts";
import { createByteReader, createByteWriter } from "#/core/codec/io.ts";

const roundTrip = <T>(codec: Codec<T>, value: T): T =>
  decodeFromBytes(codec, Uint8Array.from(encodeToBytes(codec, value)));

describe("ByteWriter / ByteReader", () => {
  test("bits は下位 bit から詰め、余りは 0", () => {
    const out = createByteWriter();
    out.bits([1, 2, 3], 2);
    expect(out.written).toEqual([0b00111001]);
    const input = createByteReader(Uint8Array.from(out.written));
    expect(input.bits(3, 2)).toEqual([1, 2, 3]);
    expect(input.done).toBe(true);
  });

  test("幅に収まらない値を書くと throw する", () => {
    expect(() => createByteWriter().bits([4], 2)).toThrow();
  });

  test("範囲外を読むと throw する", () => {
    const input = createByteReader(Uint8Array.of(1));
    input.byte();
    expect(() => input.byte()).toThrow();
    expect(() => createByteReader(new Uint8Array()).bits(1, 1)).toThrow();
  });

  test("varint は 8 byte を超える・安全な整数を超える入力を読めない", () => {
    expect(() => createByteReader(Uint8Array.from(Array(9).fill(0x80))).varint()).toThrow();
    expect(() =>
      createByteReader(Uint8Array.from([...Array(7).fill(0xff), 0x7f])).varint(),
    ).toThrow();
  });
});

describe("uint / int", () => {
  test("範囲内なら往復し、範囲外は書き込みでも読み込みでも throw する", () => {
    const codec = uint({ min: 3, max: 100 });
    expect(roundTrip(codec, 3)).toBe(3);
    expect(roundTrip(codec, 100)).toBe(100);
    expect(() => encodeToBytes(codec, 2)).toThrow();
    expect(() => encodeToBytes(codec, 101)).toThrow();
    expect(() => encodeToBytes(codec, 1.5)).toThrow();
    expect(() => decodeFromBytes(codec, Uint8Array.of(98))).toThrow();
  });

  test("int は zigzag で符号付きを 0,-1,1,-2.. の順に並べる", () => {
    const codec = int({ max: 99999 });
    expect(encodeToBytes(codec, 0)).toEqual([0]);
    expect(encodeToBytes(codec, -1)).toEqual([1]);
    expect(encodeToBytes(codec, 1)).toEqual([2]);
    expect(encodeToBytes(codec, 63)).toEqual([126]);
    for (const value of [0, -1, 1, -64, 63, -99999, 99999]) {
      expect(roundTrip(codec, value)).toBe(value);
    }
    expect(() => encodeToBytes(codec, 100000)).toThrow();
    expect(() => decodeFromBytes(codec, Uint8Array.from([0xc0, 0x9a, 0x0c]))).toThrow();
  });
});

describe("enumOf / bool / restBytes", () => {
  test("enumOf は値の添字を byte に書く", () => {
    const codec = enumOf(["a", "b", "c"]);
    expect(encodeToBytes(codec, "c")).toEqual([2]);
    expect(roundTrip(codec, "b")).toBe("b");
    expect(() => decodeFromBytes(codec, Uint8Array.of(3))).toThrow();
  });

  test("bool は 0 と 1 だけ読める", () => {
    expect(roundTrip(bool, true)).toBe(true);
    expect(() => decodeFromBytes(bool, Uint8Array.of(2))).toThrow();
  });

  test("restBytes は残りを全て持つ", () => {
    expect(roundTrip(restBytes, Uint8Array.of(1, 2, 3))).toEqual(Uint8Array.of(1, 2, 3));
  });

  test("本体の後ろに余りがあると throw する", () => {
    expect(() => decodeFromBytes(bool, Uint8Array.of(1, 1))).toThrow();
  });
});

describe("list", () => {
  const isZero = (n: number) => n === 0;
  const codec = list(uint({ max: 9 }), { max: 4, omitTrailing: isZero });

  test("個数を先頭に書き、末尾の空要素は省く", () => {
    expect(encodeToBytes(codec, [3, 0, 2])).toEqual([3, 3, 0, 2]);
    expect(encodeToBytes(codec, [3, 0, 0])).toEqual([1, 3]);
    expect(encodeToBytes(codec, [0, 0])).toEqual([0]);
    expect(roundTrip(codec, [0, 0, 5])).toEqual([0, 0, 5]);
  });

  test("上限を超える個数は書き込みでも読み込みでも throw する", () => {
    expect(() => encodeToBytes(codec, [1, 2, 3, 4, 5])).toThrow();
    expect(() => decodeFromBytes(codec, Uint8Array.of(5, 1, 1, 1, 1, 1))).toThrow();
  });

  test("要素の範囲外は throw する", () => {
    expect(() => encodeToBytes(codec, [10])).toThrow();
  });
});

describe("struct / withTail / merge / refine", () => {
  const point = struct({ x: uint({ max: 9 }), y: int({ max: 9 }) });

  test("フィールドを宣言の順に書く", () => {
    expect(encodeToBytes(point, { x: 3, y: -1 })).toEqual([3, 1]);
    expect(roundTrip(point, { x: 9, y: 9 })).toEqual({ x: 9, y: 9 });
  });

  test("withTail は先に読んだ値から後ろの形を決める", () => {
    const sized = withTail(struct({ length: uint({ max: 4 }) }), ({ length }) =>
      struct({ cells: bitArray({ width: 1, length }) }),
    );
    expect(roundTrip(sized, { length: 3, cells: [1, 0, 1] })).toEqual({
      length: 3,
      cells: [1, 0, 1],
    });
    expect(() => encodeToBytes(sized, { length: 3, cells: [1] })).toThrow();
  });

  test("merge は 2 つを続けて書き、1 つのオブジェクトにする", () => {
    const both = merge(point, struct({ flag: bool }));
    expect(roundTrip(both, { x: 1, y: 2, flag: true })).toEqual({ x: 1, y: 2, flag: true });
  });

  test("refine の条件を満たさない値は書き込みでも読み込みでも throw する", () => {
    const nonZero = refine(uint({ max: 9 }), (n) => n > 0, "zero");
    expect(roundTrip(nonZero, 4)).toBe(4);
    expect(() => encodeToBytes(nonZero, 0)).toThrow();
    expect(() => decodeFromBytes(nonZero, Uint8Array.of(0))).toThrow();
  });
});

describe("bitStruct", () => {
  const flags = bitStruct({
    count: bitEnum([1, 2] as const),
    same: bitBool,
    size: bitUint({ min: 3, max: 9 }),
  });

  test("フィールドを下位 bit から詰めて 1 byte にする", () => {
    expect(encodeToBytes(flags, { count: 2, same: true, size: 9 })).toEqual([0b11011]);
    expect(roundTrip(flags, { count: 1, same: false, size: 3 })).toEqual({
      count: 1,
      same: false,
      size: 3,
    });
  });

  test("予約 bit は読み込みで無視し、範囲外の値は throw する", () => {
    expect(decodeFromBytes(flags, Uint8Array.of(0b11000000))).toEqual({
      count: 1,
      same: false,
      size: 3,
    });
    expect(() => decodeFromBytes(flags, Uint8Array.of(0b11100))).toThrow();
    expect(() => encodeToBytes(flags, { count: 1, same: false, size: 10 })).toThrow();
  });
});
