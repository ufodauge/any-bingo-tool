import type * as vb from "valibot";

import {
  decodeVarint,
  encodeVarint,
  readByte,
  unzigzag,
  zigzag,
  type Cursor,
} from "#/core/codec/bytes.ts";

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
  readonly done: boolean;
};

export type StateSpec<S> = {
  readonly schema: vb.GenericSchema<S>;
  readonly empty: () => S;
  readonly encode: (state: S, w: Writer) => void;
  readonly decode: (r: Reader) => S;
  readonly scope: Scope;
  readonly reset?: (state: S, boardIndex: number | undefined) => S;
  readonly remapPalette?: (state: S, map: (oldIndex: number) => number) => S;
  readonly coalesce?: boolean;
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
