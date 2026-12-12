import { createStore } from "jotai";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import { collectTools, primaryTool, resolveTool, toggleableTools } from "#/core/tool/tools.ts";
import { plugins } from "#/app/registry.ts";
import { fillPlugin, LEGACY_OPERATION_MODE_KEY } from "#/plugins/fill/index.tsx";

const GRID_TAG = 1;

const toolIdStoredAs = async (legacyValue: string | null): Promise<string | undefined> => {
  const data = new Map<string, string>(
    legacyValue === null ? [] : [[LEGACY_OPERATION_MODE_KEY, legacyValue]],
  );
  vi.resetModules();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  });
  const { activeToolAtom } = await import("#/app/activeTool.ts");
  return createStore().get(activeToolAtom);
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("旧キー board:board-operation-mode の読み替え", () => {
  test("default -> fill.cycle、paint -> fill.paint", async () => {
    expect(await toolIdStoredAs('{"mode":"default"}')).toBe("fill.cycle");
    expect(await toolIdStoredAs('{"mode":"paint","currentColorIndex":2}')).toBe("fill.paint");
  });

  test("無い・壊れた・知らない mode は読み替えない (既定のツールになる)", async () => {
    expect(await toolIdStoredAs(null)).toBeUndefined();
    expect(await toolIdStoredAs("{")).toBeUndefined();
    expect(await toolIdStoredAs('{"mode":"wall"}')).toBeUndefined();
    expect(await toolIdStoredAs("3")).toBeUndefined();
  });
});

describe("registry のツール", () => {
  const tools = collectTools(plugins, GRID_TAG);

  test("fill.cycle が既定 (primary)、次が fill.paint、縁どり・壁・キャラのツールが続く", async () => {
    expect(tools.map((t) => t.id)).toEqual([
      "fill.cycle",
      "fill.paint",
      "outline.paint",
      "walls.draw",
      "pieces.place",
    ]);
    expect(resolveTool(tools, undefined)?.id).toBe("fill.cycle");
    expect(
      resolveTool(tools, await toolIdStoredAs('{"mode":"paint","currentColorIndex":1}'))?.id,
    ).toBe("fill.paint");
  });

  test("ペイント・縁どり・壁・キャラだけが付属 UI (色・キャラの選択) を持つ", () => {
    expect(tools.map((t) => t.Options !== undefined)).toEqual([false, true, true, true, true]);
  });
});

describe("fill をオフにしたプラグインの並び", () => {
  const withoutFill = collectTools(
    plugins.filter((plugin) => plugin.id !== fillPlugin.id),
    1,
  );

  test("何も選んでいないときのツールは無く、縁どりはヘッダーにチェックボックスとして出る", () => {
    expect(primaryTool(withoutFill)).toBeUndefined();
    expect(resolveTool(withoutFill, undefined)).toBeUndefined();
    expect(toggleableTools(withoutFill).map((t) => t.id)).toContain("outline.paint");
  });

  test("fill がオンならヘッダーのチェックボックスに fill.cycle は出ない", () => {
    const tools = collectTools(plugins, 1);
    expect(primaryTool(tools)?.id).toBe("fill.cycle");
    expect(toggleableTools(tools).map((t) => t.id)).not.toContain("fill.cycle");
  });
});

describe("自由な形のときだけ出るツール", () => {
  test("shape.edit は layout-shape (tag 3) のときだけ出て、末尾に並ぶ", () => {
    const shapeTools = collectTools(plugins, 3);
    expect(shapeTools.map((t) => t.id)).toEqual([
      "fill.cycle",
      "fill.paint",
      "outline.paint",
      "walls.draw",
      "pieces.place",
      "shape.edit",
    ]);
    expect(collectTools(plugins, 2).map((t) => t.id)).not.toContain("shape.edit");
  });

  test("保存されたツールがいまのレイアウトに無いときは既定のツールに戻る", () => {
    expect(resolveTool(collectTools(plugins, 1), "shape.edit")?.id).toBe("fill.cycle");
  });
});
