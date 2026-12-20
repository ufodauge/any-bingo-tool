import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import { SIDE, contextWith, setStateOf, settingNodesOf } from "#/__tests__/support.ts";
import {
  DEFAULT_EFFECT_SETUP,
  effectsAvailableFor,
  effectSetupCodec,
  EFFECT_IDS,
  SAME_ICON_ROUNDS_MAX,
  withShapeEffect,
} from "#/effects.ts";
import { shapesMessages } from "#/messages.ts";
import { shapesPlugin } from "#/plugin.ts";
import { SHAPE_IDS } from "#/shapes.ts";
import { emptyShapesState, shapesStateCodec, type ShapesState } from "#/state.ts";

describe("形の効果の設定", () => {
  const effectNodesOf = (ctx: ReturnType<typeof contextWith>) =>
    settingNodesOf(shapesPlugin.views?.settings?.(ctx) ?? []);

  const rowOf = (ctx: ReturnType<typeof contextWith>, shape: (typeof SHAPE_IDS)[number]) => {
    const node = effectNodesOf(ctx).find(
      (candidate) =>
        candidate.kind === "segmented" &&
        candidate.label === shapesMessages.shapeEffectOf(shapesMessages.shapeNames[shape]),
    );
    if (node?.kind !== "segmented") throw new Error(`${shape} is missing`);
    return node;
  };

  const choose = (
    ctx: ReturnType<typeof contextWith>,
    shape: (typeof SHAPE_IDS)[number],
    effect: string,
  ) => {
    const row = rowOf(ctx, shape);
    const index = row.options.findIndex(
      ({ label }) =>
        label === shapesMessages.effectNames[effect as keyof typeof shapesMessages.effectNames],
    );
    return setStateOf(
      shapesPlugin.handleIntent!(ctx, row.intent, { kind: "number", value: index }),
    );
  };

  test("形の点と効果は 1 つの折りたたみに、形ごとの 1 行 (点と効果) で並び、使うときの同一にする設定も同じ中に入る", () => {
    const using = contextWith({
      effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon"),
    });
    const disclosures = (shapesPlugin.views?.settings?.(using) ?? []).filter(
      (node) => node.kind === "disclosure",
    );
    expect(disclosures).toHaveLength(1);
    const inside = settingNodesOf(
      disclosures[0]?.kind === "disclosure" ? disclosures[0].children : [],
    );
    for (const shape of SHAPE_IDS) {
      const row = inside.find(
        (node) => node.kind === "group" && node.label === shapesMessages.shapeNames[shape],
      );
      if (row?.kind !== "group") throw new Error(`${shape} row is missing`);
      expect(row.children.map(({ kind }) => kind)).toEqual(["number", "segmented"]);
    }
    const labels = inside.flatMap((node) => (node.kind === "number" ? [node.label] : []));
    expect(labels).toContain(shapesMessages.sameIconRounds);
    expect(labels).toContain(shapesMessages.sameIconCells);
  });

  test("形ごとに効果の選択を出し、今の効果が選ばれている", () => {
    const ctx = contextWith();
    for (const shape of SHAPE_IDS) {
      const row = rowOf(ctx, shape);
      expect(row.options[row.selected]?.label).toBe(
        shapesMessages.effectNames[DEFAULT_EFFECT_SETUP.assignment[shape]],
      );
    }
  });

  test("中央のない形の選択肢には、中央を使う効果を出さない", () => {
    const cube = rowOf(contextWith(), "cube");
    expect(cube.options.map(({ label }) => label)).toEqual(
      effectsAvailableFor("cube").map((effect) => shapesMessages.effectNames[effect]),
    );
    expect(cube.options).toHaveLength(EFFECT_IDS.length - 2);
  });

  test("選ぶと、その形の効果だけが状態に入る", () => {
    const written = choose(contextWith(), "triple", "same-icon").effectSetup;
    expect(written).toEqual(withShapeEffect(DEFAULT_EFFECT_SETUP, "triple", "same-icon"));
  });

  test("アイコンを同一にする効果を使う形があるときだけ、ラウンド数の入力を出す", () => {
    const rounds = (ctx: ReturnType<typeof contextWith>) =>
      effectNodesOf(ctx).find(
        (node) => node.kind === "number" && node.label === shapesMessages.sameIconRounds,
      );
    expect(rounds(contextWith())).toBeUndefined();
    const using = contextWith({
      effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon"),
    });
    expect(rounds(using)).toMatchObject({
      value: DEFAULT_EFFECT_SETUP.sameIconRounds,
      max: SAME_ICON_ROUNDS_MAX,
    });
  });

  test("ラウンド数を書くと状態に入り、範囲に収まる", () => {
    const ctx = contextWith({
      effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon"),
    });
    const node = effectNodesOf(ctx).find(
      (candidate) =>
        candidate.kind === "number" && candidate.label === shapesMessages.sameIconRounds,
    );
    if (node?.kind !== "number") throw new Error("rounds input is missing");
    const write = (value: number) =>
      setStateOf(shapesPlugin.handleIntent!(ctx, node.intent, { kind: "number", value }));
    expect(write(5).effectSetup.sameIconRounds).toBe(5);
    expect(write(99).effectSetup.sameIconRounds).toBe(SAME_ICON_ROUNDS_MAX);
  });

  describe("同一にするマス数", () => {
    const CELLS = SIDE * SIDE;
    const using = contextWith({
      effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon"),
    });
    const cellsNode = (ctx: ReturnType<typeof contextWith>) =>
      effectNodesOf(ctx).find(
        (node) => node.kind === "number" && node.label === shapesMessages.sameIconCells,
      );
    const write = (ctx: ReturnType<typeof contextWith>, value: number) => {
      const node = cellsNode(ctx);
      if (node?.kind !== "number") throw new Error("cells input is missing");
      return setStateOf(shapesPlugin.handleIntent!(ctx, node.intent, { kind: "number", value }))
        .effectSetup.sameIconCells;
    };

    test("アイコンを同一にする効果を使う形があるときだけ出し、既定は盤面のマス数まで (全マス) を見せる", () => {
      expect(cellsNode(contextWith())).toBeUndefined();
      expect(cellsNode(using)).toMatchObject({ value: CELLS, min: 1, max: CELLS });
    });

    test("マス数より小さい値はそのまま保存し、マス数以上は全マスを表す上限で保存する", () => {
      expect(write(using, 4)).toBe(4);
      expect(write(using, CELLS)).toBe(MARK_CELLS_MAX);
      expect(write(using, CELLS + 10)).toBe(MARK_CELLS_MAX);
    });

    test("保存した値がマス数より小さければ、そのまま見せる", () => {
      const saved = contextWith({
        effectSetup: {
          ...withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon"),
          sameIconCells: 5,
        },
      });
      expect(cellsNode(saved)).toMatchObject({ value: 5 });
    });
  });

  test("効果の割り当ては、状態をバイト列に書いて読むと同じになる", () => {
    const state: ShapesState = {
      ...emptyShapesState(),
      effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "hold", "same-icon"),
      sameIcons: [{ boardIndex: 1, icon: 9, keys: [0, 5, 35], roundsLeft: 2 }],
    };
    const bytes = Uint8Array.from(encodeToBytes(shapesStateCodec, state));
    expect(decodeFromBytes(shapesStateCodec, bytes)).toEqual(state);
  });

  test("中央のない形に中央を使う効果を付けた状態は、書くときも読むときも受け付けない", () => {
    const invalid = {
      ...DEFAULT_EFFECT_SETUP,
      assignment: { ...DEFAULT_EFFECT_SETUP.assignment, cube: "invincible" as const },
    };
    expect(() => encodeToBytes(effectSetupCodec, invalid)).toThrow();
  });

  test("効果の割り当てを変えると、ルール説明の表の効果の列も変わる", () => {
    const effectsColumnOf = (state: Partial<ShapesState>) => {
      const ctx = contextWith(state);
      const blocks = shapesPlugin.views?.handout?.(ctx) ?? [];
      const table = blocks.find((block) => block.kind === "table");
      if (table?.kind !== "table") throw new Error("table is missing");
      return table.rows.map((row) => row[3]);
    };
    const changed = effectsColumnOf({
      effectSetup: withShapeEffect(DEFAULT_EFFECT_SETUP, "triple", "same-icon"),
    });
    expect(changed).not.toEqual(effectsColumnOf({}));
    expect(changed[0]).toEqual({
      kind: "text",
      text: shapesMessages.handout.effects.sameIcon(DEFAULT_EFFECT_SETUP.sameIconRounds),
    });
  });

  test("同一にするマス数がマス数未満なら、ルール説明の効果の文にマス数が入る", () => {
    const cells = 5;
    const ctx = contextWith({
      effectSetup: {
        ...withShapeEffect(DEFAULT_EFFECT_SETUP, "triple", "same-icon"),
        sameIconCells: cells,
      },
    });
    const table = shapesPlugin.views?.handout?.(ctx)?.find((block) => block.kind === "table");
    if (table?.kind !== "table") throw new Error("table is missing");
    expect(table.rows[0]?.[3]).toEqual({
      kind: "text",
      text: shapesMessages.handout.effects.sameIconCells(
        cells,
        DEFAULT_EFFECT_SETUP.sameIconRounds,
      ),
    });
  });

  test("新しいゲームでも効果の割り当ては残り、そろえたアイコンは戻る", () => {
    const effectSetup = withShapeEffect(DEFAULT_EFFECT_SETUP, "triple", "same-icon");
    const ctx = contextWith({
      effectSetup,
      sameIcons: [{ boardIndex: 1, icon: 1, keys: [0], roundsLeft: 2 }],
    });
    const ops = shapesPlugin.handleIntent!(ctx, { kind: "new-game" }, NO_INPUT);
    expect(setStateOf(ops)).toMatchObject({ effectSetup, sameIcons: [] });
  });
});
