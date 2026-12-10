import { describe, expect, test } from "vite-plus/test";

import type { TileContext } from "../../../core/plugin/definePlugin";
import type { Tile } from "../../../core/topology/topology";
import { decorateFill } from "../decorate";
import { createPaintColorStorage, readLegacyPaintColor } from "../paintColor";
import { clampValue, cycleAt, nextValue, setAt } from "../rows";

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
    expect([0, 1, 2, 3].map((v) => nextValue(v, 3))).toEqual([1, 2, 3, 0]);
    expect(cycleAt([0, 3, 1], 1, 3)).toEqual([0, 0, 1]);
  });

  test("値は 0..色数に丸める", () => {
    expect(clampValue(-1, 3)).toBe(0);
    expect(clampValue(9, 3)).toBe(3);
    expect(setAt([1, 1, 1, 1], [1, 3], 9, 3)).toEqual([1, 3, 1, 3]);
  });
});

describe("旧キーのペイント色の読み替え", () => {
  test("paint のときの currentColorIndex だけを色として使う", () => {
    expect(readLegacyPaintColor('{"mode":"paint","currentColorIndex":2}')).toBe(2);
    expect(readLegacyPaintColor('{"mode":"default"}')).toBeUndefined();
    expect(readLegacyPaintColor('{"mode":"paint","currentColorIndex":-1}')).toBeUndefined();
    expect(readLegacyPaintColor('{"mode":"paint"}')).toBeUndefined();
    expect(readLegacyPaintColor("{")).toBeUndefined();
    expect(readLegacyPaintColor(null)).toBeUndefined();
  });

  test("新しいキーが無いときだけ旧キーを読み、新しいキーが優先", () => {
    const data = new Map([
      ["board:board-operation-mode", '{"mode":"paint","currentColorIndex":3}'],
    ]);
    const storage = createPaintColorStorage({
      getItem: (k) => data.get(k) ?? null,
      setItem: (k, v) => void data.set(k, v),
      removeItem: (k) => void data.delete(k),
    });
    expect(storage.getItem("fill:paint-color", 0)).toBe(3);
    storage.setItem("fill:paint-color", 1);
    expect(storage.getItem("fill:paint-color", 0)).toBe(1);
    // 旧キーは書き換えない
    expect(data.get("board:board-operation-mode")).toContain("currentColorIndex");
  });

  test("旧キーがデフォルト操作・無いときは初期値", () => {
    const empty = createPaintColorStorage({
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    });
    expect(empty.getItem("fill:paint-color", 0)).toBe(0);
    const legacyDefault = createPaintColorStorage({
      getItem: (k) => (k === "board:board-operation-mode" ? '{"mode":"default"}' : null),
      setItem: () => {},
      removeItem: () => {},
    });
    expect(legacyDefault.getItem("fill:paint-color", 0)).toBe(0);
  });
});
