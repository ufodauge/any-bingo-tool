import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { definePlugin, erasePlugin, provide } from "@any-bingo/contract/plugin.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { blocksOfMarkdown, markdownUsingAllSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import { describe, expect, test } from "vite-plus/test";

import { SIDE } from "#/__tests__/support.ts";
import { DEFAULT_EFFECT_SETUP } from "#/effects.ts";
import { shapesHandout, shapesSlotsOf, type ShapesHandoutFacts } from "#/handout.ts";
import { shapesMessages } from "#/messages.ts";
import { shapesPlugin } from "#/plugin.ts";
import { DEFAULT_SCORING, withShapePoints, withWinScore } from "#/scoring.ts";
import { SHAPE_IDS, SHAPE_PATTERNS } from "#/shapes.ts";
import { emptyShapesState, NO_EFFECTS, type ShapesState } from "#/state.ts";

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
  test.each(["hint", "block"] as const)(
    "お邪魔の拒み方 %s・盤面の大きさ違いでも、例外なく変換できる",
    (enforcement) => {
      for (const size of [SIDE, 8]) {
        expect(handoutWith({ enforcement }, size).length).toBeGreaterThan(1);
      }
    },
  );

  test("先頭は、ルールの名前とアイコンの大見出し", () => {
    expect(handoutWith()[0]).toEqual({
      kind: "heading",
      level: 1,
      text: shapesMessages.label,
      icon: "shapes",
    });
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

  const pointsOfTable = (blocks: readonly DocBlock[]) =>
    tableOf(blocks).rows.map((row) => {
      const cell = row[2];
      return cell?.kind === "text" ? Number(cell.text) : NaN;
    });

  test("形の表の点は、既定の得点と同じ", () => {
    expect(pointsOfTable(handoutWith())).toEqual(
      SHAPE_IDS.map((id) => DEFAULT_SCORING.shapePoints[id]),
    );
  });

  test("形の表の点は、設定した得点に変わる", () => {
    const scoring = withShapePoints(DEFAULT_SCORING, "line", 7);
    expect(pointsOfTable(handoutWith({ scoring }))).toEqual(
      SHAPE_IDS.map((id) => scoring.shapePoints[id]),
    );
  });

  test("形の図は、形の宣言の向きのまま、トリプルから順に描く", () => {
    const figures = tableOf(handoutWith()).rows.map((row) => row[0]);
    expect(figures).toEqual(
      SHAPE_IDS.map((id) => ({
        kind: "diagram",
        diagram: {
          label: shapesMessages.shapeNames[id],
          columns: SHAPE_PATTERNS[id].variants[0]!.width,
          cells: SHAPE_PATTERNS[id].variants[0]!.cells.flat(),
        },
      })),
    );
  });

  test("流れの今の段は、お邪魔の選択待ちのとき、その段になる", () => {
    const pending = {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    };
    const flow = handoutWith({ obstacles: [[5], []], pending }).find(
      (block) => block.kind === "list" && block.ordered,
    );
    expect(flow).toMatchObject({ current: 3 });
  });
});

describe("形づくりのハンドアウトの差し込み口", () => {
  const facts = {
    label: shapesMessages.label,
    size: 6,
    teams: { teamCount: 2, colorOwners: [1, 2] },
    guide: { steps: [], current: 0, actions: [] },
    enforcement: "hint",
    scoring: DEFAULT_SCORING,
    effectSetup: DEFAULT_EFFECT_SETUP,
  } satisfies ShapesHandoutFacts;

  test.each(["hint", "block"] as const)(
    "全ての差し込み口を使う md も、例外なく変換できる (%s)",
    (enforcement) => {
      const slots = shapesSlotsOf({ ...facts, enforcement });
      expect(() => blocksOfMarkdown(markdownUsingAllSlots(slots), slots)).not.toThrow();
    },
  );

  test.each(["hint", "block"] as const)(
    "本物の handout.md も、例外なく変換できる (%s)",
    (enforcement) => {
      expect(shapesHandout({ ...facts, enforcement }).length).toBeGreaterThan(0);
    },
  );

  test("差し込み口の勝ち点とリセット点は、設定した点になる", () => {
    const scoring = withWinScore(DEFAULT_SCORING, 20);
    const { values } = shapesSlotsOf({ ...facts, scoring });
    expect(values).toMatchObject({ winScore: scoring.winScore, resetScore: scoring.resetScore });
  });
});
