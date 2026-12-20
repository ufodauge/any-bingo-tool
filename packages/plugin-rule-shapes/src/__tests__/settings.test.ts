import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextWith, setStateOf, settingNodesOf } from "#/__tests__/support.ts";
import { shapesMessages } from "#/messages.ts";
import { shapesPlugin } from "#/plugin.ts";
import {
  DEFAULT_SCORING,
  resetScoreMaxOf,
  scoringCodec,
  SHAPE_POINTS_MAX,
  withResetScore,
  withShapePoints,
  withWinScore,
} from "#/scoring.ts";
import { SHAPE_IDS } from "#/shapes.ts";
import { emptyShapesState, shapesStateCodec, type ShapesState } from "#/state.ts";

describe("設定", () => {
  test("お邪魔のマスを塗らせない設定をトグルで出し、選んだ値を状態に書く", () => {
    const ctx = contextWith();
    const setting = settingNodesOf(shapesPlugin.views?.settings?.(ctx) ?? []).find(
      (node) => node.kind === "toggle",
    );
    expect(setting).toMatchObject({ kind: "toggle", pressed: false });
    const ops = shapesPlugin.handleIntent!(
      ctx,
      { kind: "set-enforcement" },
      { kind: "boolean", value: true },
    );
    expect(setStateOf(ops).enforcement).toBe("block");
  });

  const numberNodesOf = (ctx: ReturnType<typeof contextWith>) =>
    settingNodesOf(shapesPlugin.views?.settings?.(ctx) ?? []);

  const pointsLabelOf = (shape: (typeof SHAPE_IDS)[number]) =>
    shapesMessages.shapePointsOf(shapesMessages.shapeNames[shape]);

  const inputOf = (ctx: ReturnType<typeof contextWith>, label: string) => {
    const node = numberNodesOf(ctx).find(
      (candidate) => candidate.kind === "number" && candidate.label === label,
    );
    if (node?.kind !== "number") throw new Error(`${label} is missing`);
    return node;
  };

  const write = (ctx: ReturnType<typeof contextWith>, label: string, value: number) =>
    setStateOf(
      shapesPlugin.handleIntent!(ctx, inputOf(ctx, label).intent, { kind: "number", value }),
    );

  test("勝ち点とリセット点と形ごとの点を数の入力で出し、値は今の設定になる", () => {
    const scoring = withShapePoints(withWinScore(DEFAULT_SCORING, 30), "hold", 6);
    const ctx = contextWith({ scoring });
    expect(inputOf(ctx, shapesMessages.winScore).value).toBe(scoring.winScore);
    expect(inputOf(ctx, shapesMessages.resetScore)).toMatchObject({
      value: scoring.resetScore,
      max: resetScoreMaxOf(scoring),
    });
    expect(inputOf(ctx, pointsLabelOf("hold")).value).toBe(6);
    expect(SHAPE_IDS.every((id) => inputOf(ctx, pointsLabelOf(id)).max === SHAPE_POINTS_MAX)).toBe(
      true,
    );
  });

  test("勝ち点を書くと状態に入り、リセット点は勝ち点より小さい値に収まる", () => {
    const ctx = contextWith();
    expect(write(ctx, shapesMessages.winScore, 30).scoring.winScore).toBe(30);
    const lowered = write(ctx, shapesMessages.winScore, 4).scoring;
    expect(lowered).toMatchObject({ winScore: 4, resetScore: 3 });
    expect(() => encodeToBytes(scoringCodec, lowered)).not.toThrow();
  });

  test("リセット点を書くと状態に入り、勝ち点以上にはならない", () => {
    const ctx = contextWith();
    expect(write(ctx, shapesMessages.resetScore, 4).scoring.resetScore).toBe(4);
    expect(write(ctx, shapesMessages.resetScore, 99).scoring).toEqual(
      withResetScore(DEFAULT_SCORING, DEFAULT_SCORING.winScore),
    );
  });

  test("形の点を書くと、その形だけが変わる", () => {
    const ctx = contextWith();
    expect(write(ctx, pointsLabelOf("plus"), 5).scoring).toEqual(
      withShapePoints(DEFAULT_SCORING, "plus", 5),
    );
  });

  test("設定の点は、状態をバイト列に書いて読むと同じになる", () => {
    const scoring = withShapePoints(withWinScore(DEFAULT_SCORING, 40), "cube", 9);
    const state: ShapesState = { ...emptyShapesState(), scoring };
    const bytes = Uint8Array.from(encodeToBytes(shapesStateCodec, state));
    expect(decodeFromBytes(shapesStateCodec, bytes)).toEqual(state);
  });

  test("リセット点が勝ち点以上の状態は、書くときも読むときも受け付けない", () => {
    const invalid = { ...DEFAULT_SCORING, resetScore: DEFAULT_SCORING.winScore };
    expect(() =>
      encodeToBytes(shapesStateCodec, { ...emptyShapesState(), scoring: invalid }),
    ).toThrow();
  });
});
