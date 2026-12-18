import { assertInRange, encodeToBytes, list, uint, type Codec } from "#/codec/codec.ts";
// タイル・辺に付く状態の共通 codec (keyedRowsState)
//
// 塗り・縁どり・壁などの「ボード × キー、0 = なし」の状態が使う。キーはタイルなら
// anchor (左上の単位マス id)、辺なら辺 id。値は 0 = なし、1.. = パレット番号など。
//
// レイアウト (セクション本体):
//   varint   ボード数 (BOARD_COUNT_MAX まで)。末尾の「全て 0」のボードは書かない (足りない分は 0 として扱う)
//   ボードごとに
//     byte      種類 (0=全て 0, 1=疎, 2.. = 密でビット幅 = 種類 - 1)
//     varint    キー数 (行の長さ。タイル状態は W*H、辺状態は edgeCount。EDGE_KEYS_MAX まで)
//     疎        varint 非 0 の個数, 続けて (前のキーとの差分 varint, 値 - 1 の varint) をキーの昇順で
//               先頭の差分はキーそのもの (前のキーを 0 とみなす)、2 つ目以降は 1 以上
//     密        各キーの値を種類 - 1 bit ずつ下位 bit から詰めたもの (ceil(キー数 * bit / 8) byte。余りの bit は 0)
//               ビット幅は、そのボードの最大値の bit 数
//   書き込みは密と疎の短い方を選ぶ (同じなら疎)
//   値が 0..valueMax に収まらないものは書き込みで throw する。
//   範囲を超える個数・昇順でないキー・valueMax を超える値は不正として読み込みを失敗させる
//   (core がそのセクションだけ empty にして続ける)
import { bitLength } from "#/codec/io.ts";
import { BOARD_COUNT_MAX, EDGE_KEYS_MAX } from "#/limits.ts";
import {
  resetsBoard,
  resetsEveryBoard,
  type Lifetime,
  type SharedStateDecl,
  type TileBoundDecl,
} from "#/state.ts";
import { edgeCountOf } from "#/topology/edgeId.ts";
import type { Lattice } from "#/topology/topology.ts";

export type KeyedRows = number[][];

export type KeySpace = "tile" | "edge";

const ROW_ALL_ZERO = 0;
const ROW_SPARSE = 1;
const DENSE_KIND_BASE = 1;

type PaintedKey = readonly [key: number, value: number];

export const keyCountOf = (lattice: Lattice, keySpace: KeySpace): number =>
  keySpace === "tile" ? lattice.width * lattice.height : edgeCountOf(lattice);

export const rowOf = (rows: KeyedRows, boardIndex: number, length: number): number[] => {
  const row = rows[boardIndex];
  if (row !== undefined && row.length === length) return row;
  return Array.from({ length }, (_, i) => row?.[i] ?? 0);
};

export const valueAt = (rows: KeyedRows, boardIndex: number, key: number): number =>
  rows[boardIndex]?.[key] ?? 0;

export type KeyedWrite = {
  readonly boardIndex: number;
  readonly keys: readonly number[];
  readonly value: number;
};

export const withKeyedValues = (
  rows: KeyedRows,
  { boardIndex, keys, value }: KeyedWrite,
  shape: { readonly boardCount: number; readonly keyCount: number },
): KeyedRows => {
  const targets = new Set(keys);
  return Array.from({ length: Math.max(shape.boardCount, rows.length) }, (_, i) => {
    const row = rowOf(rows, i, shape.keyCount);
    return i === boardIndex ? row.map((v, key) => (targets.has(key) ? value : v)) : row;
  });
};

const sparseRowCodec = (keys: number, valueMax: number): Codec<number[]> => {
  const count = uint({ max: keys });
  const paintedValue = uint({ min: 1, max: valueMax });
  return {
    encode: (row, out) => {
      const painted = row.flatMap((value, key): PaintedKey[] =>
        value !== 0 ? [[key, value]] : [],
      );
      count.encode(painted.length, out);
      painted.forEach(([key, value], i) => {
        out.varint(key - (painted[i - 1]?.[0] ?? 0));
        paintedValue.encode(value, out);
      });
    },
    decode: (input) => {
      const row = Array.from<number>({ length: keys }).fill(0);
      let key = 0;
      for (let i = 0, painted = count.decode(input); i < painted; i++) {
        const diff = input.varint();
        if (i > 0 && diff < 1) {
          throw new Error("Keys are not ascending");
        }
        key += diff;
        assertInRange(key, 0, keys - 1);
        row[key] = paintedValue.decode(input);
      }
      return row;
    },
  };
};

const denseRowCodec = (keys: number, width: number, valueMax: number): Codec<number[]> => ({
  encode: (row, out) => out.bits(row, width),
  decode: (input) =>
    input.bits(keys, width).map((value) => {
      assertInRange(value, 0, valueMax);
      return value;
    }),
});

const keyedRowCodec = (valueMax: number): Codec<number[]> => {
  const keyCount = uint({ max: EDGE_KEYS_MAX });
  const kind = uint({ max: DENSE_KIND_BASE + bitLength(valueMax) });

  return {
    encode: (row, out) => {
      for (const value of row) assertInRange(value, 0, valueMax);
      const width = bitLength(Math.max(0, ...row));
      const sparse = encodeToBytes(sparseRowCodec(row.length, valueMax), row);
      const isDense = width > 0 && Math.ceil((row.length * width) / 8) < sparse.length;
      if (width === 0) {
        kind.encode(ROW_ALL_ZERO, out);
        keyCount.encode(row.length, out);
      } else if (isDense) {
        kind.encode(DENSE_KIND_BASE + width, out);
        keyCount.encode(row.length, out);
        denseRowCodec(row.length, width, valueMax).encode(row, out);
      } else {
        kind.encode(ROW_SPARSE, out);
        keyCount.encode(row.length, out);
        out.bytes(sparse);
      }
    },
    decode: (input) => {
      const rowKind = kind.decode(input);
      const keys = keyCount.decode(input);
      if (rowKind === ROW_ALL_ZERO) return Array.from<number>({ length: keys }).fill(0);
      if (rowKind === ROW_SPARSE) return sparseRowCodec(keys, valueMax).decode(input);
      return denseRowCodec(keys, rowKind - DENSE_KIND_BASE, valueMax).decode(input);
    },
  };
};

const isAllZero = (row: readonly number[]): boolean => row.every((value) => value === 0);

export const keyedRowsCodec = (valueMax: number): Codec<KeyedRows> =>
  list(keyedRowCodec(valueMax), { max: BOARD_COUNT_MAX, omitTrailing: isAllZero });

type KeyedStateBase = {
  readonly lifetime: Lifetime;
  readonly valueMax: number;
  readonly holdsPaletteNumbers?: true;
  readonly coalesceRapidWrites?: true;
};

export type KeyedStateOptions = KeyedStateBase &
  (
    | { readonly keySpace: "tile"; readonly movesWithTile?: true }
    | { readonly keySpace: "edge"; readonly movesWithTile?: undefined }
  );

const tileBoundRows: TileBoundDecl<KeyedRows> = {
  occupies: (rows, { boardIndex, key }) => valueAt(rows, boardIndex, key) !== 0,
  relocate: (rows, { boardIndex, from, to }) =>
    rows.map((row, i) => {
      if (i !== boardIndex || (row[from] ?? 0) === 0) return row;
      const moved = rowOf(rows, i, Math.max(row.length, from + 1, to + 1));
      return moved.map((value, key) => (key === to ? moved[from]! : key === from ? 0 : value));
    }),
};

export type KeyedStateDecl = SharedStateDecl<KeyedRows> & { readonly keySpace: KeySpace };

const emptyRows = (): KeyedRows => [];

export const keyedRowsState = ({
  keySpace,
  lifetime,
  valueMax,
  holdsPaletteNumbers,
  coalesceRapidWrites,
  movesWithTile,
}: KeyedStateOptions): KeyedStateDecl => ({
  codec: keyedRowsCodec(valueMax),
  keySpace,
  lifetime,
  coalesceRapidWrites,
  empty: emptyRows,
  reset: (rows, scope) =>
    resetsEveryBoard(scope)
      ? emptyRows()
      : rows.map((row, i) => (resetsBoard(scope, i) ? row.map(() => 0) : row)),
  remapPalette: holdsPaletteNumbers
    ? (rows, remap) => rows.map((row) => row.map((v) => (v === 0 ? 0 : remap(v))))
    : undefined,
  tileBound: movesWithTile === true ? tileBoundRows : undefined,
});
