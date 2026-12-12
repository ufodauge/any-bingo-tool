import { createStore } from "jotai";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import type { TileContext } from "#/core/plugin/definePlugin.ts";
import type { Tile } from "#/core/topology/topology.ts";
import { decorateFill } from "#/plugins/fill/decorate.ts";
import { clampValue, setAt } from "#/core/state/keyedWrite.ts";
import { cycleAt } from "#/plugins/fill/rows.ts";

const tile = (key: number): Tile => ({ key, x: key, y: 0, width: 1, height: 1 });
const ctx = (boardIndex: number, key: number): TileContext => ({
  boardIndex,
  tile: tile(key),
  tileIndex: key,
  iconUrls: [],
  palette: ["#ff0000", "#00ff00"],
  get: () => undefined as never,
});
const base = { background: "var(--color-base-100)", content: { kind: "icon" } } as const;

describe("decorateFill", () => {
  const rows = [
    [0, 1, 2, 3],
    [2, 0],
  ];

  test("値 n の塗り色は palette[n - 1]", () => {
    expect(decorateFill(base, ctx(0, 1), rows).background).toBe("#ff0000");
    expect(decorateFill(base, ctx(0, 2), rows).background).toBe("#00ff00");
    expect(decorateFill(base, ctx(1, 0), rows).background).toBe("#00ff00");
  });

  test("未塗りは前の背景のまま (見た目は変えない)", () => {
    expect(decorateFill(base, ctx(0, 0), rows)).toBe(base);
    expect(decorateFill({ ...base, background: "red" }, ctx(1, 1), rows).background).toBe("red");
  });

  test("行・キーが無いときは未塗り、パレットに無い番号は透明", () => {
    expect(decorateFill(base, ctx(0, 9), rows)).toBe(base);
    expect(decorateFill(base, ctx(5, 0), rows)).toBe(base);
    expect(decorateFill(base, ctx(0, 3), rows).background).toBe("transparent");
  });

  test("content は触らない", () => {
    const concealed = { ...base, content: { kind: "concealed", label: "7" } } as const;
    expect(decorateFill(concealed, ctx(0, 1), rows).content).toBe(concealed.content);
  });
});

describe("塗りの行の書き換え", () => {
  test("色送りは 0 -> 1 -> ... -> 色数 -> 0 (色数 3 なら 4 周期)", () => {
    expect([0, 1, 2, 3].map((v) => cycleAt([v], 0, 3)[0])).toEqual([1, 2, 3, 0]);
    expect(cycleAt([0, 3, 1], 1, 3)).toEqual([0, 0, 1]);
  });

  test("値は 0..色数に丸める", () => {
    expect(clampValue(-1, 3)).toBe(0);
    expect(clampValue(9, 3)).toBe(3);
    expect(setAt([1, 1, 1, 1], [1, 3], 9, 3)).toEqual([1, 3, 1, 3]);
  });
});

const PAINT_COLOR_KEY = "fill:paint-color";
const LEGACY_KEY = "board:board-operation-mode";

const memoryStorage = (initial: Record<string, string>) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    storage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    },
  };
};

const paintColorStoreOn = async (storage: ReturnType<typeof memoryStorage>["storage"]) => {
  vi.resetModules();
  vi.stubGlobal("window", { localStorage: storage });
  const { fillPaintColorAtom } = await import("#/plugins/fill/paintColor.ts");
  const store = createStore();
  return { store, atom: fillPaintColorAtom };
};

const paintColorFromLegacy = async (legacy: string | null): Promise<number> => {
  const { storage } = memoryStorage(legacy === null ? {} : { [LEGACY_KEY]: legacy });
  const { store, atom } = await paintColorStoreOn(storage);
  return store.get(atom);
};

describe("旧キーのペイント色の読み替え", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("paint のときの currentColorIndex だけを色として使う", async () => {
    expect(await paintColorFromLegacy('{"mode":"paint","currentColorIndex":2}')).toBe(2);
    expect(await paintColorFromLegacy('{"mode":"default"}')).toBe(0);
    expect(await paintColorFromLegacy('{"mode":"paint","currentColorIndex":-1}')).toBe(0);
    expect(await paintColorFromLegacy('{"mode":"paint"}')).toBe(0);
    expect(await paintColorFromLegacy("{")).toBe(0);
    expect(await paintColorFromLegacy(null)).toBe(0);
  });

  test("新しいキーが無いときだけ旧キーを読み、新しいキーが優先", async () => {
    const { data, storage } = memoryStorage({
      [LEGACY_KEY]: '{"mode":"paint","currentColorIndex":3}',
    });
    const { store, atom } = await paintColorStoreOn(storage);
    expect(store.get(atom)).toBe(3);
    store.set(atom, 1);
    expect(data.get(PAINT_COLOR_KEY)).toBe("1");
    const reopened = await paintColorStoreOn(storage);
    expect(reopened.store.get(reopened.atom)).toBe(1);
    expect(data.get(LEGACY_KEY)).toContain("currentColorIndex");
  });
});
