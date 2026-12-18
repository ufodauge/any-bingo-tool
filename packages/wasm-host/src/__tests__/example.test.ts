import { readFileSync } from "node:fs";

import type { TileRef } from "@any-bingo/contract/appearance.ts";
import { paletteColor } from "@any-bingo/contract/color.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { paintCommand, tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { loadWasmPlugin } from "#/load.ts";

const EXAMPLE_TAG = 64;
const STATE_BYTES = 32;

const exampleBytes = readFileSync(
  new URL("../../../../public/plugins/example.wasm", import.meta.url),
);

const loadExample = async (): Promise<AnyPluginDefinition> => {
  const loaded = await loadWasmPlugin(exampleBytes, { usedTags: new Set() });
  if (!loaded.ok) throw loaded.error;
  return loaded.value;
};

const stateWithChecked = (...bits: number[]): Uint8Array => {
  const state = new Uint8Array(STATE_BYTES);
  for (const bit of bits) state[bit >> 3] = state[bit >> 3]! | (1 << (bit & 7));
  return state;
};

const contextOf = (plugin: AnyPluginDefinition, state: Uint8Array = new Uint8Array(0)) =>
  createHarness({ plugins: [plugin], sections: { [EXAMPLE_TAG]: state } }).contextFor(plugin);

const tileRefOf = (key: number): TileRef => ({
  boardIndex: 0,
  tile: { key, x: key % 3, y: Math.floor(key / 3), width: 1, height: 1 },
  tileIndex: key,
});

describe("見本の宣言", () => {
  test("マニフェストの内容が、プラグインの定義になる", async () => {
    const plugin = await loadExample();
    expect(plugin).toMatchObject({
      id: "example",
      tag: EXAMPLE_TAG,
      icon: "check",
      layer: "mark",
      state: { lifetime: "round" },
    });
    expect(plugin.tools).toMatchObject([
      { id: "check", icon: "check", primary: true, listensTo: ["tile"] },
    ]);
    expect(Object.keys(plugin.tools?.[0] ?? {})).toContain("click");
    expect(Object.keys(plugin.tools?.[0] ?? {})).not.toContain("press");
  });
});

describe("見た目", () => {
  test("チェックしたマスにだけ、パレット 1 の輪を付ける", async () => {
    const plugin = await loadExample();
    const ctx = contextOf(plugin, stateWithChecked(4));
    expect(plugin.decorateTile?.(ctx, tileRefOf(4))).toEqual({ ring: paletteColor(1) });
    expect(plugin.decorateTile?.(ctx, tileRefOf(3))).toBeUndefined();
  });
});

describe("道具", () => {
  test("クリックしたマスのチェックを切り替える状態の書き込みを返す", async () => {
    const plugin = await loadExample();
    const tool = plugin.tools?.[0];
    const ops = tool?.click?.(contextOf(plugin, stateWithChecked(1)), {
      kind: "tile",
      boardIndex: 0,
      key: 4,
    });
    expect(ops).toEqual([{ kind: "set-state", value: stateWithChecked(1, 4) }]);
    const again = tool?.click?.(contextOf(plugin, stateWithChecked(1, 4)), {
      kind: "tile",
      boardIndex: 0,
      key: 4,
    });
    expect(again).toEqual([{ kind: "set-state", value: stateWithChecked(1) }]);
  });

  test("オプションに、チェックの数と、チェックを外すボタンを出す", async () => {
    const plugin = await loadExample();
    const nodes = plugin.tools?.[0]?.options?.(contextOf(plugin, stateWithChecked(1, 4)));
    expect(nodes).toMatchObject([
      { kind: "counter", value: 2 },
      { kind: "button", icon: "eraser", intent: Uint8Array.of(1) },
    ]);
    const empty = plugin.tools?.[0]?.options?.(contextOf(plugin));
    expect(empty).toMatchObject([
      { kind: "counter", value: 0 },
      { kind: "button", disabled: true },
    ]);
  });

  test("意図を受けると、チェックをすべて外す", async () => {
    const plugin = await loadExample();
    const ops = plugin.handleIntent?.(contextOf(plugin, stateWithChecked(1, 4)), Uint8Array.of(1), {
      kind: "none",
    });
    expect(ops).toEqual([{ kind: "set-state", value: new Uint8Array(STATE_BYTES) }]);
    const unknown = plugin.handleIntent?.(contextOf(plugin), Uint8Array.of(9), { kind: "none" });
    expect(unknown).toEqual(
      [{ kind: "set-state", value: new Uint8Array(STATE_BYTES) }].slice(0, 0),
    );
  });
});

describe("つかめるか", () => {
  test("チェックしたマスだけ、つかめる", async () => {
    const plugin = await loadExample();
    const tool = plugin.tools?.[0];
    const ctx = contextOf(plugin, stateWithChecked(4));
    expect(tool?.grabbable?.(ctx, { kind: "tile", boardIndex: 0, key: 4 })).toBe(true);
    expect(tool?.grabbable?.(ctx, { kind: "tile", boardIndex: 0, key: 3 })).toBe(false);
  });
});

describe("マスに付く状態", () => {
  test("チェックしたマスを、占められているマスとして答える", async () => {
    const plugin = await loadExample();
    const tileBound = plugin.state?.tileBound;
    const state = stateWithChecked(4);
    expect(tileBound?.occupies(state, { boardIndex: 0, key: 4 })).toBe(true);
    expect(tileBound?.occupies(state, { boardIndex: 0, key: 3 })).toBe(false);
  });

  test("チェックを別のマスへ動かした状態を返す", async () => {
    const plugin = await loadExample();
    const moved = plugin.state?.tileBound?.relocate(stateWithChecked(1, 4), {
      boardIndex: 0,
      from: 4,
      to: 7,
    });
    expect(moved).toEqual(stateWithChecked(1, 7));
  });
});

describe("判定", () => {
  test("チェック済みのマスを塗る命令は、ヒントとして拒み、それ以外は通す", async () => {
    const plugin = await loadExample();
    const ctx = contextOf(plugin, stateWithChecked(4));
    const paint = (keys: number[]) => ({
      port: tileColorPort.id,
      command: paintCommand(0, keys, 2),
      origin: "fill",
    });
    expect(plugin.judge?.(ctx, paint([3, 4]))).toEqual({ kind: "deny", strength: "hint" });
    expect(plugin.judge?.(ctx, paint([3]))).toEqual({ kind: "allow" });
    expect(
      plugin.judge?.(ctx, {
        port: "board",
        command: { kind: "reseed", boardIndex: 0 },
        origin: "x",
      }),
    ).toEqual({
      kind: "allow",
    });
  });
});
