import { paletteColor, tokenColor } from "@any-bingo/contract/color.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { TILE_COLOR_TAG, tileColorStub } from "#/__tests__/tileColorStub.ts";
import { isBoardHidden, withBoardHidden } from "#/hiddenBoards.ts";
import { concealPlugin } from "#/plugin.ts";

const CONCEAL_TAG = 11;
const tile: Tile = { key: 5, x: 1, y: 1, width: 1, height: 1 };

const concealContext = (hiddenBits: number, rows: number[][] = []) =>
  createHarness({
    plugins: [erasePlugin(concealPlugin), erasePlugin(tileColorStub)],
    boards: gridBoards({ size: 3, count: 2 }),
    sections: { [CONCEAL_TAG]: hiddenBits, [TILE_COLOR_TAG]: rows },
  }).contextFor(concealPlugin);

const decorate = (hiddenBits: number, boardIndex: number, rows: number[][] = []) =>
  concealPlugin.decorateTile?.(concealContext(hiddenBits, rows), {
    boardIndex,
    tile,
    tileIndex: 7,
  });

describe("伏せる見た目", () => {
  test("伏せるボードの未塗りタイルを、伏せ色にし、中身を topology.tiles の添字にする", () => {
    expect(decorate(0b01, 0)).toEqual({
      background: tokenColor("concealed"),
      content: { kind: "concealed", label: "7" },
      hidesNote: true,
    });
  });

  test("ボードごとのビットで決まる (bit 0 = 1 枚目, bit 1 = 2 枚目)", () => {
    expect(decorate(0b01, 1)).toBeUndefined();
    expect(decorate(0b10, 1)?.content?.kind).toBe("concealed");
    expect(decorate(0b10, 0)).toBeUndefined();
    expect(decorate(0, 0)).toBeUndefined();
  });

  test("塗ってあるタイルは伏せない", () => {
    expect(decorate(0b01, 0, [[0, 0, 0, 0, 0, 2]])).toBeUndefined();
  });

  test("塗りの行が無い (まだ何も塗っていない) ときは未塗りとして伏せる", () => {
    expect(decorate(0b01, 0, [])?.content?.kind).toBe("concealed");
  });

  test("塗りの上に重ねる層 (cover) に置く", () => {
    expect(concealPlugin.layer).toBe("cover");
  });
});

describe("設定", () => {
  const render = (hiddenBits: number) => {
    return concealPlugin.views?.settings?.(concealContext(hiddenBits));
  };

  test("見本は、ラベルを持たない", () => {
    const [group] = render(0) ?? [];
    expect(group).toMatchObject({ children: [{ kind: "swatch" }, {}, {}] });
    expect(JSON.stringify(group)).not.toContain('"label":""');
  });

  test("伏せているボードがなければ未塗り色、あれば伏せ色の見本を出す", () => {
    expect(render(0)).toMatchObject([
      { kind: "group", children: [{ kind: "swatch", color: tokenColor("unpainted") }, {}, {}] },
    ]);
    expect(render(0b10)).toMatchObject([
      { kind: "group", children: [{ kind: "swatch", color: tokenColor("concealed") }, {}, {}] },
    ]);
  });

  test("左右のボードごとに別のアイコンの切り替えを出し、押した状態は伏せるビットを反映する", () => {
    expect(render(0b10)).toMatchObject([
      {
        children: [
          {},
          { kind: "toggle", icon: "panel-left-close", pressed: false },
          { kind: "toggle", icon: "panel-right-close", pressed: true },
        ],
      },
    ]);
  });

  test("切り替えは、そのボードのビットだけを書き換える", () => {
    const ctx = concealContext(0b01);
    const hide = (boardIndex: number, value: boolean) =>
      concealPlugin.handleIntent?.(
        ctx,
        { kind: "hide-board", boardIndex },
        { kind: "boolean", value },
      );
    expect(hide(1, true)).toEqual([{ kind: "set-state", value: 0b11 }]);
    expect(hide(0, false)).toEqual([{ kind: "set-state", value: 0 }]);
    expect(
      concealPlugin.handleIntent?.(ctx, { kind: "hide-board", boardIndex: 1 }, NO_INPUT),
    ).toEqual([]);
  });
});

describe("ビット操作", () => {
  test("withBoardHidden と isBoardHidden は往復する", () => {
    expect(isBoardHidden(withBoardHidden(0, 1, true), 1)).toBe(true);
    expect(withBoardHidden(0b11, 0, false)).toBe(0b10);
  });

  test("パレットの色は伏せ色と別の参照", () => {
    expect(paletteColor(1)).not.toEqual(tokenColor("concealed"));
  });
});
