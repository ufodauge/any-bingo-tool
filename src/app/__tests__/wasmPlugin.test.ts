import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { atom, createStore } from "jotai";
import { describe, expect, test } from "vite-plus/test";

import {
  importingGlobalModule,
  readExampleWasm,
  withAbiVersion,
  withTag,
} from "#/app/__tests__/exampleWasmSupport.ts";
import { createWasmPlugin, type WasmPluginErrorCode } from "#/app/wasmPlugin.ts";
import { INITIAL_APPEARANCE, composeAppearance, selectDecorators } from "#/core/plugin/decorate.ts";
import type { ErasedPlugin, ToolDef } from "#/core/plugin/definePlugin.ts";
import { bindGameStatusAtom } from "#/core/state/gameStatus.ts";
import { createDefaultGameStatus } from "#/core/state/status.ts";

const PALETTE = ["#fc5f5f", "#5661fb"];

const tile = (key: number): Tile => ({
  key,
  x: key % 3,
  y: Math.floor(key / 3),
  width: 1,
  height: 1,
});

const source = atom(createDefaultGameStatus(1));
bindGameStatusAtom(source);

const setup = async () => {
  const store = createStore();
  const result = await createWasmPlugin(readExampleWasm());
  if (!result.ok) throw result.error;
  return { store, plugin: result.value };
};

const click = (plugin: ErasedPlugin, store: ReturnType<typeof createStore>, key: number) => {
  const tool: ToolDef = plugin.tools![0]!;
  tool.onTile!({
    kind: "click",
    store,
    boardIndex: 0,
    topology: undefined as never,
    tile: tile(key),
  });
};

const appearanceOf = (
  plugin: ErasedPlugin,
  store: ReturnType<typeof createStore>,
  key: number,
  palette: readonly string[] = PALETTE,
) =>
  composeAppearance(selectDecorators([plugin]), {
    boardIndex: 0,
    tile: tile(key),
    tileIndex: key,
    palette,
    iconUrls: [],
    get: (owner) => store.get((owner as ErasedPlugin & { stateAtom: never }).stateAtom),
  });

const ringOf = (plugin: ErasedPlugin, store: ReturnType<typeof createStore>, key: number) =>
  appearanceOf(plugin, store, key).ring?.color;

const rejection = async (bytes: Uint8Array, used: ReadonlySet<number> = new Set()) => {
  const result = await createWasmPlugin(bytes, used);
  return result.ok ? undefined : (result.error.code satisfies WasmPluginErrorCode);
};

describe("wasm plugin adapter", () => {
  test("ラベル・tag・scope・id", async () => {
    const { plugin } = await setup();
    expect(plugin.label).toBe("チェック");
    expect(plugin.tag).toBe(64);
    expect(plugin.id).toBe("ext-64");
    expect(plugin.state?.scope).toBe("round");
    expect(plugin.tools?.map((t) => t.id)).toEqual(["ext-64.tool"]);
  });

  test("ツールで切り替えた状態が decorate の ring に出る", async () => {
    const { store, plugin } = await setup();
    expect(ringOf(plugin, store, 4)).toBeUndefined();
    click(plugin, store, 4);
    expect(ringOf(plugin, store, 4)).toBe(PALETTE[0]);
    expect(ringOf(plugin, store, 5)).toBeUndefined();
    click(plugin, store, 4);
    expect(ringOf(plugin, store, 4)).toBeUndefined();
  });

  test("状態は Uint8Array で core.sections[tag] に載る", async () => {
    const { store, plugin } = await setup();
    click(plugin, store, 4);
    const status = store.get(source);
    const bytes = status.sections[64] as Uint8Array;
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes[0]).toBe(1 << 4);
  });

  test("状態を差し替えたあとの呼び出しは、差し替えた状態を見る", async () => {
    const { store, plugin } = await setup();
    click(plugin, store, 4);
    store.set(source, createDefaultGameStatus(1));
    expect(ringOf(plugin, store, 4)).toBeUndefined();
    click(plugin, store, 6);
    expect(ringOf(plugin, store, 4)).toBeUndefined();
    expect(ringOf(plugin, store, 6)).toBe(PALETTE[0]);
  });

  test("パレットの範囲外の番号は無視する", async () => {
    const { store, plugin } = await setup();
    click(plugin, store, 4);
    expect(appearanceOf(plugin, store, 4, [])).toEqual(INITIAL_APPEARANCE);
  });

  test("imports を持つモジュールは拒否する", async () => {
    expect(await rejection(importingGlobalModule())).toBe("has-imports");
  });

  test("abi_version が違うモジュールは拒否する", async () => {
    expect(await rejection(withAbiVersion(readExampleWasm(), 2))).toBe("abi-version");
  });

  test("tag が 64..127 の外なら拒否する", async () => {
    expect(await rejection(withTag(readExampleWasm(), 63))).toBe("tag-range");
    expect(await rejection(withTag(readExampleWasm(), 128))).toBe("tag-range");
  });

  test("読み込み済みの tag と重なれば拒否する", async () => {
    expect(await rejection(readExampleWasm(), new Set([64]))).toBe("tag-collision");
  });

  test("wasm でない byte は compile エラー", async () => {
    expect(await rejection(Uint8Array.of(1, 2, 3))).toBe("compile");
  });
});
