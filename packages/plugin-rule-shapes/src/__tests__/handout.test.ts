import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { definePlugin, erasePlugin, provide } from "@any-bingo/contract/plugin.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { SIDE } from "#/__tests__/support.ts";
import { shapesPlugin } from "#/plugin.ts";
import { SHAPE_IDS, SHAPE_PATTERNS, SHAPE_POINTS } from "#/shapes.ts";
import { emptyShapesState, type ShapesState } from "#/state.ts";

const PAINT_TAG = 10;
const SHAPES_TAG = 32;

const paintStub = definePlugin<{ readonly state: KeyedRows }>({
  id: "paint-stub",
  tag: PAINT_TAG,
  label: "paint",
  icon: "paint-bucket",
  state: keyedRowsState({ keySpace: "tile", lifetime: "round", valueMax: COLORS_MAX }),
  provides: [provide({ port: tileColorPort, query: (rows) => rows, apply: (rows) => rows })],
});

const handoutWith = (state: Partial<ShapesState> = {}, size = SIDE): readonly DocBlock[] =>
  shapesPlugin.views?.handout?.(
    createHarness({
      plugins: [erasePlugin(paintStub), erasePlugin(shapesPlugin)],
      boards: gridBoards({ size, count: 2, perBoardSeed: true }),
      sections: { [PAINT_TAG]: [], [SHAPES_TAG]: { ...emptyShapesState(), ...state } },
    }).contextFor(shapesPlugin),
  ) ?? [];

const tableOf = (blocks: readonly DocBlock[]) => {
  const table = blocks.find((block) => block.kind === "table");
  if (table?.kind !== "table") throw new Error("table is missing");
  return table;
};

describe("形づくりのハンドアウト", () => {
  test("見出しは、手番のあるルール共通の順で並ぶ", () => {
    const headings = handoutWith().flatMap((block) =>
      block.kind === "heading" && block.level === 2 ? [block.text] : [],
    );
    expect(headings).toEqual([
      "目的",
      "準備",
      "1 ラウンドの流れ",
      "置ける場所",
      "得点と効果",
      "終わり方",
      "GM がすること",
    ]);
  });

  test("形の表は、形の定義の数だけ行を持ち、図は定義の最初の向きと同じ", () => {
    const { rows } = tableOf(handoutWith());
    expect(rows).toHaveLength(SHAPE_IDS.length);
    rows.forEach((row, i) => {
      const pattern = SHAPE_PATTERNS[SHAPE_IDS[i]!].variants[0]!;
      const figure = row[0];
      if (figure?.kind !== "diagram") throw new Error("figure is missing");
      expect(figure.diagram.columns).toBe(pattern.width);
      expect(figure.diagram.cells).toEqual(pattern.cells.flat());
    });
  });

  test("形の表の点は、得点の定義と同じ", () => {
    const points = tableOf(handoutWith()).rows.map((row) => {
      const cell = row[2];
      return cell?.kind === "text" ? Number(cell.text) : NaN;
    });
    expect(points).toEqual(SHAPE_IDS.map((id) => SHAPE_POINTS[id]));
  });

  test("形の図は、塗られたマスと空いていることをトリプルから順に正しく描く", () => {
    const figure = tableOf(handoutWith()).rows[0]?.[0];
    expect(figure).toMatchObject({
      kind: "diagram",
      diagram: {
        label: "トリプル",
        columns: 3,
        cells: [
          "vacant",
          "vacant",
          "filled",
          "vacant",
          "filled",
          "vacant",
          "filled",
          "vacant",
          "vacant",
        ],
      },
    });
  });

  test("回した形も数える形は、向きが複数ある形だけを挙げる", () => {
    expect(JSON.stringify(handoutWith())).toContain(
      "回した形も数える形: トリプル・ライン・ホールド",
    );
  });

  test("盤面の大きさを、今の大きさで書く", () => {
    expect(JSON.stringify(handoutWith({}, 8))).toContain("今は 8 × 8");
  });

  test("流れの今の段は、お邪魔の選択待ちのとき、その段になる", () => {
    const pending = {
      team: 1,
      effects: { picksLeft: 1, clearsObstacles: false, diamondCenters: [], pluses: 0 },
      waiting: [],
    };
    const flow = handoutWith({ obstacles: [[5], []], pending }).find(
      (block) => block.kind === "list" && block.ordered,
    );
    expect(flow).toMatchObject({ current: 3 });
  });

  test("印を出すだけの設定と拒む設定で、ほかの道具の扱いの文が変わる", () => {
    expect(JSON.stringify(handoutWith({ enforcement: "hint" }))).toContain("印が付く");
    expect(JSON.stringify(handoutWith({ enforcement: "block" }))).toContain("塗れない");
  });

  test("点の区切り (15 点・30 点) を、得点の定義から書く", () => {
    const text = JSON.stringify(handoutWith());
    expect(text).toContain("15 点以上");
    expect(text).toContain("30 点");
  });
});
