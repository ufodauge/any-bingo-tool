import { paletteColor, tokenColor } from "@any-bingo/contract/color.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { boardsOfRects, gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { TILE_COLOR_TAG, tileColorStub } from "#/__tests__/tileColorStub.ts";
import { scorePlugin, scoreState } from "#/plugin.ts";

const SCORE_TAG = 12;

const scoreContext = (
  mode: "count" | "size",
  rows: number[][],
  boards = gridBoards({ size: 3, count: 2 }),
) =>
  createHarness({
    plugins: [erasePlugin(scorePlugin), erasePlugin(tileColorStub)],
    boards,
    sections: { [SCORE_TAG]: mode, [TILE_COLOR_TAG]: rows },
  }).contextFor(scorePlugin);

const WIDE_TILE_BOARDS = boardsOfRects(3, [
  [
    { x: 0, y: 0, width: 2, height: 2 },
    ...[2, 5, 6, 7, 8].map((i) => ({ x: i % 3, y: Math.floor(i / 3), width: 1, height: 1 })),
  ],
  [],
]);

const counterValues = (ctx: ReturnType<typeof scoreContext>, boardIndex: number) => {
  const nodes = scorePlugin.views?.boardHeader?.(ctx, boardIndex) ?? [];
  const group = nodes.find((node) => node.kind === "group");
  return group?.kind === "group"
    ? group.children.map((node) => (node.kind === "counter" ? node.value : undefined))
    : [];
};

describe("盤面の見出し", () => {
  test("盤面ごとに、未塗りと各色のマス数を、色の印つきで出す", () => {
    const ctx = scoreContext("count", [[1, 1, 0, 2]]);
    const nodes = scorePlugin.views?.boardHeader?.(ctx, 0) ?? [];
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({
      kind: "group",
      children: [
        { kind: "counter", value: 6, mark: tokenColor("unpainted") },
        { kind: "counter", value: 2, mark: paletteColor(1) },
        { kind: "counter", value: 1, mark: paletteColor(2) },
        { kind: "counter", value: 0, mark: paletteColor(3) },
      ],
    });
    expect(counterValues(ctx, 1)).toEqual([9, 0, 0, 0]);
  });

  test("数え方の切り替えは、盤面に 1x1 でないマスがないときは出さない", () => {
    const nodes = scorePlugin.views?.boardHeader?.(scoreContext("count", []), 0) ?? [];
    expect(nodes.some((node) => node.kind === "button")).toBe(false);
  });

  test("1x1 でないマスがあれば、数え方の切り替えを、今の数え方に応じたアイコンで出す", () => {
    const buttonIcon = (mode: "count" | "size") =>
      scorePlugin.views
        ?.boardHeader?.(scoreContext(mode, [], WIDE_TILE_BOARDS), 0)
        .find((node) => node.kind === "button");
    expect(buttonIcon("count")).toMatchObject({ icon: "square-plus" });
    expect(buttonIcon("size")).toMatchObject({ icon: "weight" });
  });

  test("面積で数えるときは、タイルの幅 x 高さを足す", () => {
    const ctx = scoreContext("size", [[1]], WIDE_TILE_BOARDS);
    expect(counterValues(ctx, 0).slice(0, 2)).toEqual([5, 4]);
  });
});

describe("意図", () => {
  test("切り替えは数え方を入れ替える", () => {
    const toggle = (mode: "count" | "size") =>
      scorePlugin.handleIntent?.(
        scoreContext(mode, []),
        { kind: "toggle-count-mode" },
        { kind: "none" },
      );
    expect(toggle("count")).toEqual([{ kind: "set-state", value: "size" }]);
    expect(toggle("size")).toEqual([{ kind: "set-state", value: "count" }]);
  });

  test("数え方の初期値はマス数", () => {
    expect(scoreState.empty()).toBe("count");
  });
});
