/// <reference types="node" />

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const publishedPath = fileURLToPath(
  new URL("../../../public/plugins/example.wasm", import.meta.url),
);

export const readExampleWasm = (): Uint8Array => new Uint8Array(readFileSync(publishedPath));

const ABI_VERSION_FUNCTION = [0x04, 0x00, 0x41, 0x01, 0x0b];
const TAG_FUNCTION = [0x05, 0x00, 0x41, 0xc0, 0x00, 0x0b];

const WASM_HEADER = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
const IMPORT_SECTION_OF_GLOBAL = [2, 10, 1, 3, 101, 110, 118, 1, 103, 3, 127, 0];

const occurrencesOf = (bytes: Uint8Array, pattern: readonly number[]): number[] =>
  Array.from(bytes.keys()).filter((start) => pattern.every((byte, i) => bytes[start + i] === byte));

const replaceUnique = (
  bytes: Uint8Array,
  pattern: readonly number[],
  replacement: readonly number[],
): Uint8Array => {
  const starts = occurrencesOf(bytes, pattern);
  if (starts.length !== 1) throw new Error(`pattern found ${starts.length} times`);
  const patched = bytes.slice();
  patched.set(replacement, starts[0]);
  return patched;
};

export const withAbiVersion = (bytes: Uint8Array, abiVersion: number): Uint8Array =>
  replaceUnique(bytes, ABI_VERSION_FUNCTION, [0x04, 0x00, 0x41, abiVersion, 0x0b]);

/**
 * @example withTag(bytes, 63)
 * @example withTag(bytes, 128)
 */
export const withTag = (bytes: Uint8Array, tag: number): Uint8Array =>
  replaceUnique(bytes, TAG_FUNCTION, [0x05, 0x00, 0x41, ...signedLeb128(tag), 0x0b]);

const signedLeb128 = (value: number): number[] =>
  value < 0x40 ? [value | 0x80, 0x00] : [(value & 0x7f) | 0x80, value >> 7];

export const importingGlobalModule = (): Uint8Array =>
  Uint8Array.from([...WASM_HEADER, ...IMPORT_SECTION_OF_GLOBAL]);
