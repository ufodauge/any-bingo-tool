import * as vb from "valibot";

import {
  definePlugin,
  type ErasedPlugin,
  erasePlugin,
  type TileAppearance,
} from "../core/plugin/definePlugin";
import { latticeAtom } from "../core/state/gameStatus";
import {
  EXTERNAL_PLUGIN_LABEL_MAX,
  EXTERNAL_PLUGIN_STATE_MAX,
  EXTERNAL_PLUGIN_TAG_MAX,
  EXTERNAL_PLUGIN_TAG_MIN,
} from "../core/state/limits";
import type { Reader, Scope, StateSpec } from "../core/state/spec";
import type { Tile } from "../core/topology/topology";
import { err, ok, type Result } from "../libs/result";

export const WASM_ABI_VERSION = 1;

export type WasmPluginErrorCode =
  | "compile"
  | "has-imports"
  | "missing-export"
  | "abi-version"
  | "tag-range"
  | "tag-collision"
  | "label"
  | "capacity"
  | "memory";

export class WasmPluginError extends Error {
  readonly code: WasmPluginErrorCode;
  constructor(code: WasmPluginErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

type Exports = {
  readonly memory: WebAssembly.Memory;
  readonly abi_version: () => number;
  readonly tag: () => number;
  readonly label_ptr: () => number;
  readonly label_len: () => number;
  readonly state_ptr: () => number;
  readonly state_capacity: () => number;
  readonly scope?: () => number;
  readonly decorate?: (...args: number[]) => number;
  readonly on_tile?: (...args: number[]) => number;
};

const REQUIRED_FUNCTIONS = [
  "abi_version",
  "tag",
  "label_ptr",
  "label_len",
  "state_ptr",
  "state_capacity",
] as const;

const SCOPES: readonly Scope[] = ["round", "tiles", "lattice", "persistent"];
const DEFAULT_SCOPE: Scope = "persistent";

const BACKGROUND_SHIFT = 0;
const RING_SHIFT = 8;
const CONCEAL_BIT = 1 << 16;
const PALETTE_NUMBER_MASK = 0xff;
const CONCEALED_LABEL = "?";

const fail = (code: WasmPluginErrorCode, message: string) =>
  err(new WasmPluginError(code, message));

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const callOr = <T>(fallback: T, fn: () => T): T => {
  try {
    return fn();
  } catch (error) {
    console.error(error);
    return fallback;
  }
};

const isFunction = (value: unknown): value is (...args: number[]) => number =>
  typeof value === "function";

const missingRequiredExports = (exports: WebAssembly.Exports): string[] => [
  ...(exports.memory instanceof WebAssembly.Memory ? [] : ["memory"]),
  ...REQUIRED_FUNCTIONS.filter((key) => !isFunction(exports[key])),
];

/** @example paletteNumberOf(0x0102, 8) // => 1 */
const paletteNumberOf = (delta: number, shift: number): number =>
  (delta >>> shift) & PALETTE_NUMBER_MASK;

const applyDelta = (
  app: TileAppearance,
  delta: number,
  palette: readonly string[],
): TileAppearance => {
  const background = palette[paletteNumberOf(delta, BACKGROUND_SHIFT) - 1];
  const ring = palette[paletteNumberOf(delta, RING_SHIFT) - 1];
  return {
    ...app,
    ...(background === undefined ? {} : { background }),
    ...(ring === undefined ? {} : { ring: { color: ring } }),
    ...((delta & CONCEAL_BIT) === 0
      ? {}
      : { content: { kind: "concealed" as const, label: CONCEALED_LABEL } }),
  };
};

function* readAllBytes(r: Reader): Generator<number> {
  while (!r.done) yield r.byte("state");
}

const opaqueState = (scope: Scope): StateSpec<Uint8Array> => {
  const empty = new Uint8Array(0);
  return {
    schema: vb.instance(Uint8Array),
    empty: () => empty,
    encode: (bytes, w) => bytes.forEach((b) => w.byte(b)),
    decode: (r) => Uint8Array.from(readAllBytes(r)),
    scope,
  };
};

const readLabel = (exports: Exports): Result<string, WasmPluginError> => {
  const ptr = exports.label_ptr();
  const len = exports.label_len();
  if (len < 1 || len > EXTERNAL_PLUGIN_LABEL_MAX) {
    return fail("label", `label_len must be 1..${EXTERNAL_PLUGIN_LABEL_MAX}: ${len}`);
  }
  if (ptr < 0 || ptr + len > exports.memory.buffer.byteLength) {
    return fail("memory", "label is outside of memory");
  }
  try {
    return ok(
      new TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array(exports.memory.buffer, ptr, len),
      ),
    );
  } catch {
    return fail("label", "label is not valid UTF-8");
  }
};

const validateLayout = (exports: Exports, usedTags: ReadonlySet<number>) => {
  const abi = exports.abi_version();
  if (abi !== WASM_ABI_VERSION) {
    return fail(
      "abi-version",
      `abi_version ${abi} is not supported (expected ${WASM_ABI_VERSION})`,
    );
  }
  const tag = exports.tag();
  if (!Number.isInteger(tag) || tag < EXTERNAL_PLUGIN_TAG_MIN || tag > EXTERNAL_PLUGIN_TAG_MAX) {
    return fail(
      "tag-range",
      `tag must be ${EXTERNAL_PLUGIN_TAG_MIN}..${EXTERNAL_PLUGIN_TAG_MAX}: ${tag}`,
    );
  }
  if (usedTags.has(tag)) {
    return fail("tag-collision", `tag ${tag} is already used`);
  }
  const capacity = exports.state_capacity();
  const ptr = exports.state_ptr();
  if (capacity < 0 || capacity > EXTERNAL_PLUGIN_STATE_MAX) {
    return fail("capacity", `state_capacity must be 0..${EXTERNAL_PLUGIN_STATE_MAX}: ${capacity}`);
  }
  if (ptr < 0 || ptr + capacity > exports.memory.buffer.byteLength) {
    return fail("memory", "state buffer is outside of memory");
  }
  return ok({ tag, capacity, ptr });
};

const tileArguments = (boardIndex: number, tile: Tile): number[] => [
  boardIndex,
  tile.key,
  tile.x,
  tile.y,
  tile.width,
  tile.height,
];

const createStateBuffer = (exports: Exports, ptr: number, capacity: number) => {
  let synced: Uint8Array | undefined;
  const view = () => new Uint8Array(exports.memory.buffer, ptr, capacity);
  return {
    sync: (state: Uint8Array): boolean => {
      if (state.length > capacity) return false;
      if (synced !== state) {
        const buffer = view();
        buffer.fill(0);
        buffer.set(state);
        synced = state;
      }
      return true;
    },
    take: (length: number): Uint8Array => {
      const buffer = view();
      const next = buffer.slice(0, length);
      buffer.fill(0, length);
      synced = next;
      return next;
    },
  };
};

export const createWasmPlugin = async (
  bytes: Uint8Array,
  usedTags: ReadonlySet<number> = new Set(),
): Promise<Result<ErasedPlugin, WasmPluginError>> => {
  const compiled = await WebAssembly.compile(bytes as BufferSource).then(
    (module) => ok(module),
    (error: unknown) => fail("compile", messageOf(error)),
  );
  if (!compiled.ok) return compiled;
  const imports = WebAssembly.Module.imports(compiled.value);
  if (imports.length > 0) {
    return fail(
      "has-imports",
      `module imports ${imports.map((i) => `${i.module}.${i.name}`).join(", ")}`,
    );
  }
  const instance = await WebAssembly.instantiate(compiled.value, {}).then(
    (value) => ok(value),
    (error: unknown) => fail("compile", messageOf(error)),
  );
  if (!instance.ok) return instance;
  const raw = instance.value.exports;
  const missing = missingRequiredExports(raw);
  if (missing.length > 0) {
    return fail("missing-export", `missing exports: ${missing.join(", ")}`);
  }
  const exports = raw as unknown as Exports;
  const layout = validateLayout(exports, usedTags);
  if (!layout.ok) return layout;
  const label = readLabel(exports);
  if (!label.ok) return label;

  const { tag, capacity, ptr } = layout.value;
  const buffer = createStateBuffer(exports, ptr, capacity);
  const scope =
    SCOPES[callOr(-1, () => exports.scope?.() ?? SCOPES.indexOf(DEFAULT_SCOPE))] ?? DEFAULT_SCOPE;
  const { decorate, on_tile: onTile } = exports;

  const plugin = definePlugin<Uint8Array>({
    id: `ext-${tag}`,
    tag,
    label: label.value,
    state: opaqueState(scope),
    decorateTile:
      decorate === undefined
        ? undefined
        : (app, { boardIndex, tile, palette }, state) =>
            buffer.sync(state)
              ? applyDelta(
                  app,
                  callOr(0, () => decorate(state.length, ...tileArguments(boardIndex, tile))),
                  palette,
                )
              : app,
    tools:
      onTile === undefined
        ? undefined
        : [
            {
              id: `ext-${tag}.tool`,
              label: label.value,
              onTile: ({ kind, store, boardIndex, tile }) => {
                if (kind !== "click") return;
                const state = store.get(plugin.stateAtom);
                if (!buffer.sync(state)) return;
                const lattice = store.get(latticeAtom);
                const length = callOr(-1, () =>
                  onTile(
                    state.length,
                    ...tileArguments(boardIndex, tile),
                    lattice.width,
                    lattice.height,
                  ),
                );
                if (length < 0 || length > capacity) return;
                store.set(plugin.stateAtom, buffer.take(length));
              },
            },
          ],
  });
  return ok(erasePlugin(plugin));
};
