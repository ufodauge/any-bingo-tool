import { decodeFromBytes } from "@any-bingo/contract/codec/codec.ts";
import { wireManifestCodec, type WireManifest } from "@any-bingo/contract/wire/manifest.ts";

import { messageOf, WasmPluginError } from "#/errors.ts";

export const ABI_VERSION = 2;
export const IO_CAPACITY_MIN = 1024;
export const IO_CAPACITY_MAX = 1048576;
export const NO_RESULT = -1;

export type WasmCall = (entry: number, requestLength: number) => number;

export type WasmModule = {
  readonly memory: WebAssembly.Memory;
  readonly ioPointer: number;
  readonly ioCapacity: number;
  readonly call: WasmCall;
  readonly manifest: WireManifest;
};

type Exports = {
  readonly memory: WebAssembly.Memory;
  readonly abi_version: () => number;
  readonly io_ptr: () => number;
  readonly io_capacity: () => number;
  readonly manifest: () => number;
  readonly call: WasmCall;
};

const REQUIRED_FUNCTIONS = ["abi_version", "io_ptr", "io_capacity", "manifest", "call"] as const;

const isFunction = (value: unknown): value is (...args: number[]) => number =>
  typeof value === "function";

const missingExportsOf = (exports: WebAssembly.Exports): string[] => [
  ...(exports.memory instanceof WebAssembly.Memory ? [] : ["memory"]),
  ...REQUIRED_FUNCTIONS.filter((name) => !isFunction(exports[name])),
];

const compile = async (bytes: Uint8Array): Promise<WebAssembly.Module> => {
  try {
    return await WebAssembly.compile(bytes as Uint8Array<ArrayBuffer>);
  } catch (error) {
    throw new WasmPluginError("compile", messageOf(error));
  }
};

const instantiate = (module: WebAssembly.Module): WebAssembly.Instance => {
  const imports = WebAssembly.Module.imports(module);
  if (imports.length > 0) {
    throw new WasmPluginError(
      "has-imports",
      `Imports are not allowed: ${imports.map(({ module: from, name }) => `${from}.${name}`).join(", ")}`,
    );
  }
  try {
    return new WebAssembly.Instance(module, {});
  } catch (error) {
    throw new WasmPluginError("compile", messageOf(error));
  }
};

const exportsOf = (instance: WebAssembly.Instance): Exports => {
  const missing = missingExportsOf(instance.exports);
  if (missing.length > 0) {
    throw new WasmPluginError("missing-export", `Missing exports: ${missing.join(", ")}`);
  }
  return instance.exports as unknown as Exports;
};

const callExport = <T>(
  code: "abi-version" | "capacity" | "manifest" | "memory",
  run: () => T,
): T => {
  try {
    return run();
  } catch (error) {
    throw new WasmPluginError(code, messageOf(error));
  }
};

const readManifest = (exports: Exports, ioPointer: number, ioCapacity: number): WireManifest => {
  const length = callExport("manifest", () => exports.manifest());
  if (!Number.isInteger(length) || length < 0 || length > ioCapacity) {
    throw new WasmPluginError("manifest", `Manifest length out of range: ${length}`);
  }
  const bytes = new Uint8Array(exports.memory.buffer, ioPointer, length).slice();
  try {
    return decodeFromBytes(wireManifestCodec, bytes);
  } catch (error) {
    throw new WasmPluginError("manifest", messageOf(error));
  }
};

export const openWasmModule = async (bytes: Uint8Array): Promise<WasmModule> => {
  const exports = exportsOf(instantiate(await compile(bytes)));
  const version = callExport("abi-version", () => exports.abi_version());
  if (version !== ABI_VERSION) {
    throw new WasmPluginError("abi-version", `abi_version must be ${ABI_VERSION}: ${version}`);
  }
  const ioCapacity = callExport("capacity", () => exports.io_capacity());
  if (
    !Number.isInteger(ioCapacity) ||
    ioCapacity < IO_CAPACITY_MIN ||
    ioCapacity > IO_CAPACITY_MAX
  ) {
    throw new WasmPluginError(
      "capacity",
      `io_capacity must be ${IO_CAPACITY_MIN}..${IO_CAPACITY_MAX}: ${ioCapacity}`,
    );
  }
  const ioPointer = callExport("memory", () => exports.io_ptr());
  if (
    !Number.isInteger(ioPointer) ||
    ioPointer < 0 ||
    ioPointer + ioCapacity > exports.memory.buffer.byteLength
  ) {
    throw new WasmPluginError("memory", "The exchange buffer is outside of the memory");
  }
  return {
    memory: exports.memory,
    ioPointer,
    ioCapacity,
    call: exports.call,
    manifest: readManifest(exports, ioPointer, ioCapacity),
  };
};
