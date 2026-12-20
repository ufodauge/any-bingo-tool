import { paletteColor } from "@any-bingo/contract/color.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextWith, declared, markOf, rowWith, unitTile } from "#/__tests__/support.ts";
import { shapesMessages } from "#/messages.ts";
import { shapesPlugin } from "#/plugin.ts";

describe("見た目", () => {
  test("下書き・お邪魔・無敵のマスに印を付ける", () => {
    const ctx = contextWith(
      {
        ...declared(1, [{ team: 1, boardIndex: 0, key: 3 }]),
        obstacles: [[5], []],
        invincible: [[], [8]],
      },
      [[], rowWith({ 8: 2 })],
    );
    expect(markOf(ctx, 0, 3)).toEqual(["draft"]);
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "discouraged"]);
    expect(markOf(ctx, 1, 8)).toEqual(["invincible"]);
  });

  test("拒む設定では、お邪魔のマスに置けない印を付ける", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "unavailable", "idle"]);
  });

  test("置く段では、手数の残っているチームの盤面の空きマスに candidate を出す", () => {
    const full = [
      { team: 2, boardIndex: 1, key: 1 },
      { team: 2, boardIndex: 1, key: 2 },
      { team: 1, boardIndex: 0, key: 3 },
    ];
    const ctx = contextWith({ ...declared(1, full), obstacles: [[5], []] }, [rowWith({ 4: 1 })]);
    expect(markOf(ctx, 0, 6)).toEqual(["candidate"]);
    expect(markOf(ctx, 0, 4)).toBeUndefined();
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "discouraged"]);
    expect(markOf(ctx, 1, 6)).toBeUndefined();
  });

  test("勝者を待っているあいだと、勝ちが決まった後は、盤面のマスを idle で弱める", () => {
    expect(markOf(contextWith(), 0, 6)).toEqual(["idle"]);
    expect(markOf(contextWith({ ...declared(1), champion: 1 }), 1, 6)).toEqual(["idle"]);
  });

  test("下書きのマスに、置くチームの代表色を予告の色として返す", () => {
    const ctx = contextWith(declared(1, [{ team: 2, boardIndex: 1, key: 3 }]));
    const decoration = shapesPlugin.decorateTile?.(ctx, {
      boardIndex: 1,
      tile: unitTile(3),
      tileIndex: 3,
    });
    expect(decoration?.preview).toEqual(paletteColor(2));
  });

  test("チームの欄に、そのチームの得点を出す", () => {
    const ctx = contextWith({ scores: [7, 3] });
    expect(shapesPlugin.views?.teamColumn?.(ctx, 1)?.[0]).toEqual({
      kind: "counter",
      label: shapesMessages.score,
      value: 3,
      mark: paletteColor(2),
    });
  });
});
