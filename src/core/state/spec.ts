// プラグインが URL に載せる状態の定義 (StateSpec) と、その codec が使う Writer / Reader
//
// StateSpec は 1 つの状態の「形・既定値・バイナリ表現・寿命」だけを持つ。
// URL 全体のどこに置くか (tag) は PluginDef 側が持ち、core の codec がセクションとして並べる。
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import type * as vb from "valibot";

import {
  decodeVarint,
  encodeVarint,
  readByte,
  unzigzag,
  zigzag,
  type Cursor,
} from "../codec/bytes.ts";

/**
 * 状態が何の変化で意味を失うか
 * - round: 1 回の対戦の記録。シード変更・盤サイズ変更で消える
 * - tiles: タイルの属性。分割が変わるシード変更・盤サイズ変更で消える
 * - lattice: 格子の上の地形。盤サイズ変更で消える (シード変更では残る)
 * - persistent: 盤とは独立した設定。どのイベントでも残る
 */
export type Scope = "round" | "tiles" | "lattice" | "persistent";

export type Writer = {
  byte(n: number): void;
  varint(n: number): void;
  zigzag(n: number): void;
  /** values を width bit ずつ、下位 bit から詰めて書く (ceil(個数 * width / 8) byte。余りの bit は 0) */
  bits(values: readonly number[], width: number): void;
};

export type Reader = {
  byte(label: string): number;
  varint(label: string): number;
  zigzag(label: string): number;
  bits(count: number, width: number, label: string): number[];
  /** 本体を読み切ったか。セクションの長さと合うかの確認に使う */
  readonly done: boolean;
};

export type StateSpec<S> = {
  readonly schema: vb.GenericSchema<S>;
  /** 既定値。core がメモ化するので、呼ぶたびに同じ参照が返る前提で扱ってよい */
  readonly empty: () => S;
  readonly encode: (state: S, w: Writer) => void;
  /** 不正なら throw。core はそのセクションだけ empty に置き換えて続行する */
  readonly decode: (r: Reader) => S;
  readonly scope: Scope;
  /** boardIndex が undefined のときは全ボード。省略すると empty に戻す */
  readonly reset?: (state: S, boardIndex: number | undefined) => S;
  /** 色を消したときに、状態の中のパレット番号を付け替える。map は 1 以上の番号だけを受け取り、0 を返すと「なし」 */
  readonly remapPalette?: (state: S, map: (oldIndex: number) => number) => S;
  /** 連続入力を 500ms で 1 件の undo にまとめるか */
  readonly coalesce?: boolean;
  /** タイル / 辺に付く状態 (defineKeyedState) のときだけ。行の長さを格子から決めるのに使う */
  readonly keySpace?: "tile" | "edge";
};

export type WriterImpl = Writer & { readonly bytes: number[] };

export const createWriter = (): WriterImpl => {
  const bytes: number[] = [];
  return {
    bytes,
    byte: (n) => {
      if (!Number.isInteger(n) || n < 0 || n > 255) {
        throw new Error(`Byte out of range: ${n}`);
      }
      bytes.push(n);
    },
    varint: (n) => encodeVarint(n, bytes),
    zigzag: (n) => encodeVarint(zigzag(n), bytes),
    bits: (values, width) => {
      const packed = Array.from<number>({ length: Math.ceil((values.length * width) / 8) }).fill(0);
      values.forEach((v, i) => {
        for (let b = 0; b < width; b++) {
          if ((v >> b) & 1) {
            const pos = i * width + b;
            packed[pos >> 3]! |= 1 << (pos & 7);
          }
        }
      });
      bytes.push(...packed);
    },
  };
};

/** bytes 全体を 1 つのセクション本体として読む Reader。範囲外を読むと throw する */
export const createReader = (bytes: Uint8Array): Reader => {
  const cursor: Cursor = { pos: 0 };
  return {
    byte: (label) => readByte(bytes, cursor, label),
    varint: (label) => decodeVarint(bytes, cursor, label),
    zigzag: (label) => unzigzag(decodeVarint(bytes, cursor, label)),
    bits: (count, width, label) => {
      const values: number[] = [];
      for (let i = 0; i < count; i++) {
        let v = 0;
        for (let b = 0; b < width; b++) {
          const pos = i * width + b;
          const byte = bytes[cursor.pos + (pos >> 3)];
          if (byte === undefined) {
            throw new Error(`Unexpected end of buffer (${label})`);
          }
          v |= ((byte >> (pos & 7)) & 1) << b;
        }
        values.push(v);
      }
      cursor.pos += Math.ceil((count * width) / 8);
      return values;
    },
    get done() {
      return cursor.pos >= bytes.length;
    },
  };
};
