import { describe, expect, test } from "vite-plus/test";

import type { ErasedPlugin } from "../../plugin/definePlugin";
import { createToolIdStorage, type StringBackend } from "../activeTool";
import { collectTools, resolveTool } from "../tools";

const withTools = (id: string, ...toolIds: string[]): ErasedPlugin => ({
  id,
  label: id,
  tools: toolIds.map((toolId) => ({
    id: toolId,
    label: toolId,
    primary: toolId.endsWith(".one") ? (true as const) : undefined,
  })),
});

describe("collectTools", () => {
  test("registry の並び順で集める", () => {
    const tools = collectTools([
      { id: "none", label: "none" },
      withTools("a", "a.one", "a.two"),
      withTools("b", "b.one"),
    ]);
    expect(tools.map((t) => t.id)).toEqual(["a.one", "a.two", "b.one"]);
  });

  test("id が重複したら throw", () => {
    expect(() => collectTools([withTools("a", "x"), withTools("b", "x")])).toThrow(/duplicated/);
  });
});

describe("resolveTool", () => {
  const tools = collectTools([withTools("a", "a.one", "a.two")]);

  test("保存された id のツールを返す", () => {
    expect(resolveTool(tools, "a.two")?.id).toBe("a.two");
  });

  test("未選択・知らない id は primary のツールに戻す", () => {
    expect(resolveTool(tools, undefined)?.id).toBe("a.one");
    expect(resolveTool(tools, "gone.tool")?.id).toBe("a.one");
  });

  test("primary のツールが無ければ未選択・知らない id は undefined", () => {
    const tools = collectTools([{ id: "a", label: "a", tools: [{ id: "a.x", label: "x" }] }]);
    expect(resolveTool(tools, undefined)).toBeUndefined();
    expect(resolveTool(tools, "gone.tool")).toBeUndefined();
  });

  test("ツールが無ければ undefined", () => {
    expect(resolveTool([], "x")).toBeUndefined();
  });
});

const memoryBackend = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  const backend: StringBackend = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return { backend, data };
};

describe("createToolIdStorage", () => {
  test("toolId だけを JSON の文字列で保存する", () => {
    const { backend, data } = memoryBackend();
    const storage = createToolIdStorage({ backend });
    storage.setItem("k", "fill.paint");
    expect(data.get("k")).toBe('"fill.paint"');
    expect(storage.getItem("k", undefined)).toBe("fill.paint");
    storage.setItem("k", undefined);
    expect(data.has("k")).toBe(false);
  });

  test("新しいキーが無ければ旧キーの読み替えを使い、新しいキーがあればそちらが優先", () => {
    const { backend } = memoryBackend({ old: "legacy-value" });
    const storage = createToolIdStorage({
      backend,
      readLegacy: (read) => (read("old") === null ? undefined : "from-legacy"),
    });
    expect(storage.getItem("k", undefined)).toBe("from-legacy");
    storage.setItem("k", "chosen");
    expect(storage.getItem("k", undefined)).toBe("chosen");
  });

  test("壊れた値・文字列でない値は未選択として扱う", () => {
    expect(
      createToolIdStorage({ backend: memoryBackend({ k: "{" }).backend }).getItem("k", undefined),
    ).toBeUndefined();
    expect(
      createToolIdStorage({ backend: memoryBackend({ k: "5" }).backend }).getItem("k", undefined),
    ).toBeUndefined();
  });

  test("localStorage が無い環境では何も保存せず未選択", () => {
    const storage = createToolIdStorage({ backend: undefined });
    storage.setItem("k", "x");
    expect(storage.getItem("k", undefined)).toBeUndefined();
  });
});
