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

export const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);
