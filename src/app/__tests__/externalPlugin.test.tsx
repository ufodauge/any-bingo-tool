/// <reference types="node" />

import { readFileSync } from "node:fs";

import { paletteColor } from "@any-bingo/contract/color.ts";
import { tileAppearanceOf } from "@any-bingo/engine/appearance.ts";
import { BASE_MANIFEST, fakeModule } from "@any-bingo/wasm-host/__tests__/fakeModule.ts";
import { createStore } from "jotai";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import {
  chooseTool,
  clickOn,
  currentStatus,
  gameWith,
  renderBoard,
  renderWith,
  stubBrowser,
  tileAt,
  type Store,
} from "#/app/__tests__/support.tsx";
import { registryAtom } from "#/app/registry.ts";
import { engineScopeAtom, resolutionAtom, togglePluginAtom } from "#/app/scope.ts";
import { ExternalPluginEditor } from "#/features/settings/ExternalPluginEditor.tsx";
import { PluginToggles } from "#/features/settings/PluginToggles.tsx";
import {
  externalPluginStatusesAtom,
  externalPluginUrlsAtom,
  startExternalPluginLoading,
} from "#/features/store/externalPlugins.ts";

stubBrowser();

const exampleBytes = new Uint8Array(
  readFileSync(new URL("../../../public/plugins/example.wasm", import.meta.url)),
);

const EXAMPLE_URL = "plugins/example.wasm";
const EXAMPLE_TAG = 64;

const servingFiles = (files: Readonly<Record<string, Uint8Array>>) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const bytes = files[new URL(url).pathname.slice(1)];
      return bytes === undefined
        ? { ok: false, status: 404 }
        : { ok: true, status: 200, arrayBuffer: async () => bytes.slice().buffer };
    }),
  );
};

const stops: (() => void)[] = [];

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

const settled = async (store: Store, url: string) => {
  await vi.waitFor(() => {
    expect(store.get(externalPluginStatusesAtom)[url]?.status).not.toBe("loading");
    expect(store.get(externalPluginStatusesAtom)[url]).toBeDefined();
  });
  return store.get(externalPluginStatusesAtom)[url];
};

const startLoading = (store: Store, urls: string[]): Store => {
  store.set(externalPluginUrlsAtom, urls);
  stops.push(startExternalPluginLoading(store));
  return store;
};

const gameLoading = (urls: string[]): Store =>
  startLoading(
    gameWith((status) => ({ ...status, core: { ...status.core, boardSize: 3 } })),
    urls,
  );

describe("外部プラグインの登録", () => {
  test("見本の wasm を読み込むと、状態が「読み込み済み」になり、機能の一覧に現れる", async () => {
    servingFiles({ [EXAMPLE_URL]: exampleBytes });
    const store = gameLoading([EXAMPLE_URL]);

    expect(await settled(store, EXAMPLE_URL)).toEqual({ status: "ready", id: "example" });

    expect(store.get(registryAtom).pluginById("example")?.tag).toBe(EXAMPLE_TAG);
    expect(renderWith(store, <PluginToggles />)).toContain("チェック");
  });

  test("有効にするまでは、外部プラグインは動かない", async () => {
    servingFiles({ [EXAMPLE_URL]: exampleBytes });
    const store = gameLoading([EXAMPLE_URL]);
    await settled(store, EXAMPLE_URL);

    expect(store.get(resolutionAtom).active.pluginById("example")).toBeUndefined();
    expect(store.get(resolutionAtom).availability.get("example")).toEqual({ kind: "off" });
  });

  test("有効にして道具でマスを押すと、チェックの輪が見た目に出て、状態が URL に残る", async () => {
    servingFiles({ [EXAMPLE_URL]: exampleBytes });
    const store = gameLoading([EXAMPLE_URL]);
    await settled(store, EXAMPLE_URL);

    store.set(togglePluginAtom, "example");
    chooseTool(store, "example.check");
    clickOn(store, "example.check", tileAt(0, 4));

    const tile = store.get(engineScopeAtom);
    const board = tile.snapshot.boards.boards[0]!;
    const appearance = tileAppearanceOf(tile, {
      boardIndex: 0,
      tile: { ...board.lattice, key: 4, x: 1, y: 1, width: 1, height: 1 },
      tileIndex: 4,
    });
    expect(appearance.ring).toEqual(paletteColor(1));
    expect(currentStatus(store).sections[EXAMPLE_TAG]).toBeInstanceOf(Uint8Array);
    expect(renderBoard(store, 0)).toContain("--tile-ring");
  });

  test("外部プラグインの状態は、URL から読み直しても残る", async () => {
    servingFiles({ [EXAMPLE_URL]: exampleBytes });
    const store = gameLoading([EXAMPLE_URL]);
    await settled(store, EXAMPLE_URL);
    store.set(togglePluginAtom, "example");
    chooseTool(store, "example.check");
    clickOn(store, "example.check", tileAt(0, 4));
    const written = currentStatus(store).sections[EXAMPLE_TAG] as Uint8Array;

    const reopened = startLoading(createStore(), [EXAMPLE_URL]);

    expect(Array.from(currentStatus(reopened).sections[EXAMPLE_TAG] as Uint8Array)).toEqual(
      Array.from(written),
    );
  });

  test("取得できない URL は、状態に失敗とその理由が出て、登録されない", async () => {
    servingFiles({});
    const store = gameLoading([EXAMPLE_URL]);

    expect(await settled(store, EXAMPLE_URL)).toEqual({ status: "error", message: "HTTP 404" });
    expect(store.get(registryAtom).pluginById("example")).toBeUndefined();
  });

  test("wasm として読めないデータは、状態に失敗が出る", async () => {
    servingFiles({ [EXAMPLE_URL]: Uint8Array.from([1, 2, 3]) });
    const store = gameLoading([EXAMPLE_URL]);

    const status = await settled(store, EXAMPLE_URL);

    expect(status?.status).toBe("error");
    expect(store.get(registryAtom).plugins.some(({ id }) => id === "example")).toBe(false);
  });

  test("失敗した URL があっても、ほかの URL は読み込まれる", async () => {
    servingFiles({ [EXAMPLE_URL]: exampleBytes });
    const store = gameLoading(["missing.wasm", EXAMPLE_URL]);

    expect((await settled(store, "missing.wasm"))?.status).toBe("error");
    expect(await settled(store, EXAMPLE_URL)).toEqual({ status: "ready", id: "example" });
    expect(store.get(registryAtom).pluginById("example")).toBeDefined();
  });

  test("実行中に止まったプラグインは、状態が失敗に変わり、理由が出る", async () => {
    const trapping = fakeModule({
      manifest: { ...BASE_MANIFEST, id: "trapping", tag: 70, layer: "mark" },
      call: { kind: "trap" },
    });
    servingFiles({ "trapping.wasm": trapping });
    const store = gameLoading(["trapping.wasm"]);
    expect(await settled(store, "trapping.wasm")).toEqual({ status: "ready", id: "trapping" });
    store.set(togglePluginAtom, "trapping");

    renderBoard(store, 0);

    await vi.waitFor(() => {
      expect(store.get(externalPluginStatusesAtom)["trapping.wasm"]?.status).toBe("error");
    });
  });

  test("登録した URL の一覧に、状態が表示される", async () => {
    servingFiles({ [EXAMPLE_URL]: exampleBytes });
    const store = gameLoading([EXAMPLE_URL]);
    await settled(store, EXAMPLE_URL);

    const html = renderWith(store, <ExternalPluginEditor />);

    expect(html).toContain(EXAMPLE_URL);
  });
});
