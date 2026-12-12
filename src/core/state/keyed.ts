// タイル・辺に付く状態の共通 codec (defineKeyedState)
//
// 塗り・縁どり・壁などの「ボード × キー、0 = なし」の状態が使う。キーはタイルなら
// anchor (左上の単位マス id)、辺なら辺 id。値は 0 = なし、1.. = パレット番号など。
//
// レイアウト (セクション本体):
//   varint   ボード数。末尾の「全て 0」のボードは書かない (読み込み側は足りない分を 0 として扱う)
//   ボードごとに
//     byte      モード (0=全て 0, 1=密, 2=疎)
//     varint    キー数 (行の長さ。タイル状態は W*H、辺状態は edgeCount)
//     モード 1  byte ビット幅 w (そのボードの最大値の bit 数。1..valueMax の bit 数)、
//               続けて各キーの値を w bit で下位 bit から詰めたもの
//               (ceil(キー数 * w / 8) byte。余りの bit は 0)
//     モード 2  varint 非 0 の個数, 続けて (前のキーとの差分 varint, 値 varint) をキーの昇順で
//               先頭の差分はキーそのもの (前のキーを 0 とみなす)、2 つ目以降は 1 以上
//   書き込みは密と疎の短い方を選ぶ (同じなら疎)
//   値が 0..valueMax に収まらないものは書き込み時に 0 へ丸める
//   ボード数は BOARD_COUNT_MAX、キー数は EDGE_KEYS_MAX (辺は 180 本が最大) までで、
//   それを超える入力・昇順でないキー・valueMax を超える値は不正として読み込みを失敗させる
//   (core がそのセクションだけ empty にして続ける)
import * as vb from "valibot";

import { encodeVarint } from "#/core/codec/bytes.ts";
import type { Plugin } from "#/core/plugin/definePlugin.ts";
import { edgeCountOf } from "#/core/topology/edgeId.ts";
import type { Lattice } from "#/core/topology/topology.ts";
import { BOARD_COUNT_MAX, EDGE_KEYS_MAX } from "#/core/state/limits.ts";
import type { Reader, Scope, StateSpec, Writer } from "#/core/state/spec.ts";

export type KeyedRows = number[][];

export type KeySpace = "tile" | "edge";

const MODE_EMPTY = 0;
const MODE_DENSE = 1;
const MODE_SPARSE = 2;

const bitLength = (n: number): number => (n <= 0 ? 0 : 32 - Math.clz32(n));

export const keyCountOf = (lattice: Lattice, keySpace: KeySpace): number =>
  keySpace === "tile" ? lattice.width * lattice.height : edgeCountOf(lattice);

export const keySpaceOf = (plugin: Plugin<KeyedRows>): KeySpace => {
  const keySpace = plugin.state?.keySpace;
  if (keySpace === undefined) {
    throw new Error(`Plugin "${plugin.id}" has no keyed state`);
  }
  return keySpace;
};

export const normalizeKeyedRow = (
  rows: KeyedRows,
  boardIndex: number,
  length: number,
): readonly number[] => {
  const row = rows[boardIndex];
  if (row !== undefined && row.length === length) return row;
  return Array.from({ length }, (_, i) => row?.[i] ?? 0);
};

export type KeyedStateOptions = {
  keySpace: KeySpace;
  scope: Scope;
  valueMax: number;
  palette?: boolean;
  coalesce?: boolean;
};

type PaintedKey = readonly [key: number, value: number];

const encodeSparseBody = (painted: readonly PaintedKey[]): number[] => {
  const body: number[] = [];
  encodeVarint(painted.length, body);
  painted.forEach(([key, value], i) => {
    encodeVarint(key - (painted[i - 1]?.[0] ?? 0), body);
    encodeVarint(value, body);
  });
  return body;
};

export const defineKeyedState = ({
  keySpace,
  scope,
  valueMax,
  palette = false,
  coalesce,
}: KeyedStateOptions): StateSpec<KeyedRows> => {
  const valueOk = (v: unknown): v is number =>
    typeof v === "number" && Number.isInteger(v) && v > 0 && v <= valueMax;
  const widthMax = bitLength(valueMax);

  const schema = vb.pipe(
    vb.array(
      vb.pipe(
        vb.array(vb.pipe(vb.number(), vb.safeInteger(), vb.minValue(0), vb.maxValue(valueMax))),
        vb.maxLength(EDGE_KEYS_MAX),
      ),
    ),
    vb.maxLength(BOARD_COUNT_MAX),
  );

  const encodeBoard = (row: readonly number[], w: Writer): void => {
    if (row.length > EDGE_KEYS_MAX) {
      throw new Error("Too many keys");
    }
    const values = row.map((v) => (valueOk(v) ? v : 0));
    const painted = values.flatMap((v, key): PaintedKey[] => (v !== 0 ? [[key, v]] : []));

    if (painted.length === 0) {
      w.byte(MODE_EMPTY);
      w.varint(values.length);
      return;
    }

    const width = bitLength(Math.max(...values));
    const denseLength = 1 + Math.ceil((values.length * width) / 8);
    const sparse = encodeSparseBody(painted);

    w.byte(denseLength < sparse.length ? MODE_DENSE : MODE_SPARSE);
    w.varint(values.length);
    if (denseLength < sparse.length) {
      w.byte(width);
      w.bits(values, width);
    } else {
      for (const b of sparse) w.byte(b);
    }
  };

  const decodeDenseRow = (r: Reader, keys: number): number[] => {
    const width = r.byte("keyed width");
    if (width < 1 || width > widthMax) {
      throw new Error(`Invalid bit width: ${width}`);
    }
    return r.bits(keys, width, "keyed values").map((v) => {
      if (v > valueMax) {
        throw new Error(`Value out of range: ${v}`);
      }
      return v;
    });
  };

  const decodeSparseRow = (r: Reader, keys: number): number[] => {
    const row = Array.from<number>({ length: keys }).fill(0);
    const count = r.varint("keyed count");
    if (count > keys) {
      throw new Error(`Too many entries: ${count}`);
    }
    let key = 0;
    for (let i = 0; i < count; i++) {
      const diff = r.varint("keyed key");
      if (i > 0 && diff < 1) {
        throw new Error("Keys are not ascending");
      }
      key += diff;
      const value = r.varint("keyed value");
      if (key >= keys) {
        throw new Error(`Invalid key: ${key}`);
      }
      if (value < 1 || value > valueMax) {
        throw new Error(`Value out of range: ${value}`);
      }
      row[key] = value;
    }
    return row;
  };

  const decodeBoard = (r: Reader): number[] => {
    const mode = r.byte("keyed mode");
    const keys = r.varint("keyed keys");
    if (keys > EDGE_KEYS_MAX) {
      throw new Error(`Too many keys: ${keys}`);
    }
    switch (mode) {
      case MODE_EMPTY:
        return Array.from<number>({ length: keys }).fill(0);
      case MODE_DENSE:
        return decodeDenseRow(r, keys);
      case MODE_SPARSE:
        return decodeSparseRow(r, keys);
      default:
        throw new Error(`Unknown keyed mode: ${mode}`);
    }
  };

  const emptyRows: KeyedRows = [];

  return {
    schema,
    keySpace,
    scope,
    coalesce,
    empty: () => emptyRows,
    encode: (rows, w) => {
      if (rows.length > BOARD_COUNT_MAX) {
        throw new Error("Too many boards");
      }
      const boards = rows.findLastIndex((row) => row.some(valueOk)) + 1;
      w.varint(boards);
      rows.slice(0, boards).forEach((row) => encodeBoard(row, w));
    },
    decode: (r) => {
      const boards = r.varint("keyed boards");
      if (boards > BOARD_COUNT_MAX) {
        throw new Error(`Too many boards: ${boards}`);
      }
      return Array.from({ length: boards }, () => decodeBoard(r));
    },
    reset: (rows, boardIndex) =>
      boardIndex === undefined
        ? emptyRows
        : rows.map((row, i) => (i === boardIndex ? row.map(() => 0) : row)),
    remapPalette: palette
      ? (rows, map) => rows.map((row) => row.map((v) => (v === 0 ? 0 : map(v))))
      : undefined,
  };
};
