import { createStore } from "jotai";
import { describe, expect, test } from "vite-plus/test";

import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";
import { createActiveToolAtom } from "#/core/tool/activeTool.ts";
import { collectTools, resolveTool } from "#/core/tool/tools.ts";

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
  const backend = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  return { backend, data };
};

const activeToolOn = (options: Omit<Parameters<typeof createActiveToolAtom>[0], "key">) => {
  const atom = createActiveToolAtom({ key: "k", ...options });
  const store = createStore();
  return { read: () => store.get(atom), write: (id: string | undefined) => store.set(atom, id) };
};

describe("createActiveToolAtom", () => {
  test("toolId だけを JSON の文字列で保存する", () => {
    const { backend, data } = memoryBackend();
    const tool = activeToolOn({ backend });
    tool.write("fill.paint");
    expect(data.get("k")).toBe('"fill.paint"');
    expect(tool.read()).toBe("fill.paint");
    tool.write(undefined);
    expect(data.has("k")).toBe(false);
  });

  test("新しいキーが無ければ旧キーの読み替えを使い、新しいキーがあればそちらが優先", () => {
    const { backend } = memoryBackend({ old: "legacy-value" });
    const tool = activeToolOn({
      backend,
      readLegacy: (read) => (read("old") === null ? undefined : "from-legacy"),
    });
    expect(tool.read()).toBe("from-legacy");
    tool.write("chosen");
    expect(tool.read()).toBe("chosen");
  });

  test("壊れた値・文字列でない値は未選択として扱う", () => {
    expect(activeToolOn({ backend: memoryBackend({ k: "{" }).backend }).read()).toBeUndefined();
    expect(activeToolOn({ backend: memoryBackend({ k: "5" }).backend }).read()).toBeUndefined();
  });

  test("localStorage が無い環境では何も保存せず未選択", () => {
    const tool = activeToolOn({ backend: undefined });
    tool.write("x");
    expect(tool.read()).toBe("x");
    expect(activeToolOn({ backend: undefined }).read()).toBeUndefined();
  });
});
