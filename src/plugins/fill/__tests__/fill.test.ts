import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { createStore } from "jotai";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import type { TileContext } from "#/core/plugin/definePlugin.ts";
import { setAt } from "#/core/state/keyedWrite.ts";
import { decorateFill } from "#/plugins/fill/decorate.ts";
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
const base = { background: "var(--color-raised)", content: { kind: "icon" } } as const;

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
    expect(setAt([1, 1, 1, 1], [1, 3], 9, 3)).toEqual([1, 3, 1, 3]);
  });
});

const PAINT_COLOR_KEY = "fill:paint-color";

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

const paintColorStoredAs = async (stored: string | null): Promise<number> => {
  const { storage } = memoryStorage(stored === null ? {} : { [PAINT_COLOR_KEY]: stored });
  const { store, atom } = await paintColorStoreOn(storage);
  return store.get(atom);
};

describe("保存されたペイント色", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("0 以上の整数だけを色として使う", async () => {
    expect(await paintColorStoredAs("2")).toBe(2);
    expect(await paintColorStoredAs("-1")).toBe(0);
    expect(await paintColorStoredAs("1.5")).toBe(0);
    expect(await paintColorStoredAs("{")).toBe(0);
    expect(await paintColorStoredAs(null)).toBe(0);
  });

  test("選んだ色は保存され、開き直しても残る", async () => {
    const { data, storage } = memoryStorage({});
    const { store, atom } = await paintColorStoreOn(storage);
    store.set(atom, 1);
    expect(data.get(PAINT_COLOR_KEY)).toBe("1");
    const reopened = await paintColorStoreOn(storage);
    expect(reopened.store.get(reopened.atom)).toBe(1);
  });
});
