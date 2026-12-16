import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { describe, expect, test } from "vite-plus/test";

import { composeAppearance, selectDecorators } from "#/core/plugin/decorate.ts";
import { erasePlugin, type TileContext } from "#/core/plugin/definePlugin.ts";
import { CONCEALED_COLOR, decorateConceal } from "#/plugins/conceal/decorate.ts";
import { concealPlugin } from "#/plugins/conceal/index.tsx";
import { fillPlugin } from "#/plugins/fill/index.ts";

const tile: Tile = { key: 5, x: 1, y: 1, width: 1, height: 1 };

const ctx = (boardIndex: number, filled: number[][], tileIndex = 7): TileContext => ({
  boardIndex,
  tile,
  tileIndex,
  palette: ["#ff0000"],
  iconUrls: [],
  get: ((plugin: { tag?: number }) =>
    plugin.tag === fillPlugin.tag ? filled : undefined) as TileContext["get"],
});
const base = { background: "var(--color-raised)", content: { kind: "icon" } } as const;

describe("decorateConceal", () => {
  const unpainted = [Array.from({ length: 9 }, () => 0)];

  test("伏せるボードの未塗りタイルを、伏せ色にし、中身を anchor ではなく topology.tiles の添字にする", () => {
    const out = decorateConceal(base, ctx(0, unpainted), 0b01);
    expect(out.background).toBe(CONCEALED_COLOR);
    expect(out.content).toEqual({ kind: "concealed", label: "7" });
  });

  test("ボードごとのビットで決まる (bit 0 = 1 枚目, bit 1 = 2 枚目)", () => {
    const two = [unpainted[0]!, unpainted[0]!];
    expect(decorateConceal(base, ctx(1, two), 0b01)).toBe(base);
    expect(decorateConceal(base, ctx(1, two), 0b10).content.kind).toBe("concealed");
    expect(decorateConceal(base, ctx(0, two), 0b10)).toBe(base);
    expect(decorateConceal(base, ctx(0, two), 0)).toBe(base);
  });

  test("塗ってあるタイルは伏せない", () => {
    const painted = [[0, 0, 0, 0, 0, 2, 0, 0, 0]];
    expect(decorateConceal(base, ctx(0, painted), 0b01)).toBe(base);
  });

  test("塗りの行が無い (まだ何も塗っていない) ときは未塗りとして伏せる", () => {
    expect(decorateConceal(base, ctx(0, []), 0b01).content.kind).toBe("concealed");
  });
});

describe("fill と conceal の合成順", () => {
  const plugins = [erasePlugin(concealPlugin), erasePlugin(fillPlugin)];
  const decorators = selectDecorators(plugins);
  const compose = (filled: number[][], hidden: number) =>
    composeAppearance(decorators, {
      ...ctx(0, filled),
      get: ((p: { tag?: number }) =>
        p.tag === fillPlugin.tag ? filled : hidden) as TileContext["get"],
    });

  test("decorateOrder で fill が先、conceal が後になる (並びが逆でも)", () => {
    expect(decorators.map((p) => p.id)).toEqual(["fill", "conceal"]);
  });

  test("未塗りで伏せる: 伏せ色が勝つ。塗ると塗り色で中身が見える", () => {
    const hidden = compose([[0, 0, 0, 0, 0, 0]], 0b01);
    expect(hidden.background).toBe(CONCEALED_COLOR);
    expect(hidden.content).toEqual({ kind: "concealed", label: "7" });

    const painted = compose([[0, 0, 0, 0, 0, 1]], 0b01);
    expect(painted.background).toBe("#ff0000");
    expect(painted.content).toEqual({ kind: "icon" });
  });

  test("伏せない設定のときは未着色のまま", () => {
    expect(compose([[0, 0, 0, 0, 0, 0]], 0)).toEqual({
      background: "var(--color-raised)",
      content: { kind: "icon" },
    });
  });
});
