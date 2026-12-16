import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { err, type Result } from "@any-bingo/contract/util/result.ts";

export type WasmPluginErrorCode =
  | "compile"
  | "has-imports"
  | "missing-export"
  | "abi-version"
  | "manifest"
  | "tag-range"
  | "tag-collision"
  | "capacity"
  | "memory"
  | "call"
  | "unsupported";

export class WasmPluginError extends Error {
  readonly code: WasmPluginErrorCode;
  constructor(code: WasmPluginErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export type WasmLoadOptions = { readonly usedTags: ReadonlySet<number> };

export const loadWasmPlugin = async (
  _bytes: Uint8Array,
  _options: WasmLoadOptions,
): Promise<Result<AnyPluginDefinition, WasmPluginError>> =>
  err(new WasmPluginError("unsupported", "wasm plugin ABI v2 host is not built yet"));
