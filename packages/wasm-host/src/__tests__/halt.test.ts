import type { TileRef } from "@any-bingo/contract/appearance.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { BASE_MANIFEST, fakeModule, type FakeCall } from "#/__tests__/fakeModule.ts";
import { wasmPluginHealthOf, watchWasmPluginHealth, type WasmPluginHealth } from "#/health.ts";
import { loadWasmPlugin } from "#/load.ts";

const TILE: TileRef = {
  boardIndex: 0,
  tile: { key: 0, x: 0, y: 0, width: 1, height: 1 },
  tileIndex: 0,
};

const loadCalling = async (call: FakeCall): Promise<AnyPluginDefinition> => {
  const loaded = await loadWasmPlugin(fakeModule({ manifest: BASE_MANIFEST, call }), {
    usedTags: new Set(),
  });
  if (!loaded.ok) throw loaded.error;
  return loaded.value;
};

const decorate = (plugin: AnyPluginDefinition) =>
  plugin.decorateTile?.(createHarness({ plugins: [plugin] }).contextFor(plugin), TILE);

describe("実行中の停止", () => {
  test("結果なしを返すだけなら、止まらない", async () => {
    const plugin = await loadCalling({ kind: "result", length: -1 });
    expect(decorate(plugin)).toBeUndefined();
    expect(wasmPluginHealthOf(plugin)).toEqual({ kind: "running" });
  });

  test.each([
    ["trap", { kind: "trap" } as const],
    ["範囲外の長さ", { kind: "result", length: 1025 } as const],
    ["読めない応答", { kind: "result", length: 0 } as const],
  ])("%s は、その呼び出しを何もしない結果にして、プラグインを止める", async (_name, call) => {
    const plugin = await loadCalling(call);
    const seen: WasmPluginHealth[] = [];
    watchWasmPluginHealth(plugin, (health) => seen.push(health));
    expect(decorate(plugin)).toBeUndefined();
    expect(wasmPluginHealthOf(plugin).kind).toBe("halted");
    expect(decorate(plugin)).toBeUndefined();
    expect(seen).toHaveLength(1);
  });
});
