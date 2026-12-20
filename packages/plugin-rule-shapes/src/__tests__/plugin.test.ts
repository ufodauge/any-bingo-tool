import type { TileDecoration } from "@any-bingo/contract/appearance.ts";
import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { paletteColor } from "@any-bingo/contract/color.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX, MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import { ALLOW, deny, type Op } from "@any-bingo/contract/op.ts";
import {
  definePlugin,
  erasePlugin,
  provide,
  type AnyPluginDefinition,
} from "@any-bingo/contract/plugin.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import {
  EMPTY_TILE_APPEARANCE,
  inLayerOrder,
  mergeTileAppearance,
} from "@any-bingo/engine/appearance.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { SIDE } from "#/__tests__/support.ts";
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
import { emptyShapesState, NO_EFFECTS, shapesStateCodec, type ShapesState } from "#/state.ts";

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

const rowWith = (painted: Readonly<Record<number, number>>): number[] =>
  Array.from({ length: SIDE * SIDE }, (_, key) => painted[key] ?? 0);

const contextWith = (
  state: Partial<ShapesState> = {},
  paint: number[][] = [],
  icons = iconsNamed([]),
) =>
  createHarness({
    icons,
    plugins: [erasePlugin(paintStub), erasePlugin(shapesPlugin)],
    boards: gridBoards({ size: SIDE, count: 2, perBoardSeed: true }),
    sections: {
      [PAINT_TAG]: paint,
      [SHAPES_TAG]: { ...emptyShapesState(), ...state },
    },
  }).contextFor(shapesPlugin);

const unitTile = (key: number): Tile => ({
  key,
  x: key % SIDE,
  y: Math.floor(key / SIDE),
  width: 1,
  height: 1,
});

const placeTool = shapesPlugin.tools![0]!;

const click = (ctx: ReturnType<typeof contextWith>, boardIndex: number, key: number) =>
  placeTool.click!(ctx, { kind: "tile", boardIndex, key });

const declared = (winner: number, draft: ShapesState["turn"]["draft"] = []) => ({
  turn: { completedRounds: 0, stage: 0, winner, draft },
});

const setStateOf = (ops: readonly Op[]) =>
  ops.find((op) => op.kind === "set-state")?.value as ShapesState;

const paintCommandsOf = (ops: readonly Op[]) =>
  ops.flatMap((op) => (op.kind === "command" && op.port === tileColorPort.id ? [op.command] : []));

const markOf = (ctx: ReturnType<typeof contextWith>, boardIndex: number, key: number) =>
  shapesPlugin.decorateTile?.(ctx, { boardIndex, tile: unitTile(key), tileIndex: key })?.marks;

describe("宣言", () => {
  test("ルールとして、2 枚の盤面・単位マス・6 以上・2 チーム・盤面ごとの種を条件にする", () => {
    expect(shapesPlugin.slot).toBe("rule");
    expect(shapesPlugin.tag).toBe(32);
    expect(shapesPlugin.conditions).toEqual([
      { kind: "board-count", equals: 2 },
      { kind: "unit-cells" },
      { kind: "board-size-at-least", min: 6 },
      { kind: "team-count", equals: 2 },
      { kind: "per-board-seed" },
    ]);
  });

  test("状態はバイト列に書いて読むと同じになる", () => {
    const state: ShapesState = {
      ...emptyShapesState(),
      scores: [12, 4],
      obstacles: [[3], [7, 9]],
      invincible: [[], [8]],
      reset: { status: "granted", holder: 2, rights: [1, 0] },
      champion: 0,
      batch: 7,
      log: [
        { batch: 6, team: 2, shape: "plus", points: 3, consumed: [8, 13, 14, 15, 20] },
        { batch: 7, team: 1, shape: "hold", points: 2, consumed: [1, 3] },
      ],
      pending: {
        team: 1,
        effects: {
          ...NO_EFFECTS,
          picksLeft: 1,
          clearsObstacles: true,
          obstacleCenters: [7],
          randomTakes: 1,
        },
        waiting: [2],
      },
    };
    const bytes = Uint8Array.from(encodeToBytes(shapesStateCodec, state));
    expect(decodeFromBytes(shapesStateCodec, bytes)).toEqual(state);
  });
});

describe("置く道具", () => {
  test("勝者を決める前は、マスを下書きに入れない", () => {
    expect(click(contextWith(), 0, 3)).toEqual([]);
  });

  test("クリックしたマスを、盤面の持ち主のチームの下書きに入れる", () => {
    const ctx = contextWith(declared(1));
    expect(setStateOf(click(ctx, 0, 3)).turn.draft).toEqual([{ team: 1, boardIndex: 0, key: 3 }]);
  });

  test("下書きにあるマスをもう一度クリックすると外す", () => {
    const ctx = contextWith(declared(1, [{ team: 1, boardIndex: 0, key: 3 }]));
    expect(setStateOf(click(ctx, 0, 3)).turn.draft).toEqual([]);
  });

  test("勝者は 3 マス、敗者は 2 マスまでしか入れない", () => {
    const winnerFull = contextWith(
      declared(1, [
        { team: 1, boardIndex: 0, key: 1 },
        { team: 1, boardIndex: 0, key: 2 },
        { team: 1, boardIndex: 0, key: 4 },
      ]),
    );
    expect(click(winnerFull, 0, 3)).toEqual([]);
    expect(setStateOf(click(winnerFull, 1, 3)).turn.draft).toHaveLength(4);
    const loserFull = contextWith(
      declared(1, [
        { team: 2, boardIndex: 1, key: 1 },
        { team: 2, boardIndex: 1, key: 2 },
      ]),
    );
    expect(click(loserFull, 1, 3)).toEqual([]);
  });

  test("塗られたマスとお邪魔のマスは下書きに入れない", () => {
    const ctx = contextWith({ ...declared(1), obstacles: [[5], []] }, [rowWith({ 4: 1 })]);
    expect(click(ctx, 0, 4)).toEqual([]);
    expect(click(ctx, 0, 5)).toEqual([]);
    expect(click(ctx, 0, 6)).not.toEqual([]);
  });

  test("勝ちが決まった後と、お邪魔の選択待ちの間は置けない", () => {
    expect(click(contextWith({ ...declared(1), champion: 1 }), 0, 3)).toEqual([]);
    const pending = {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    };
    expect(click(contextWith({ ...declared(1), pending }), 0, 3)).toEqual([]);
  });
});

describe("確定", () => {
  const draft = [
    { team: 1, boardIndex: 0, key: 0 },
    { team: 1, boardIndex: 0, key: 7 },
    { team: 2, boardIndex: 1, key: 14 },
  ];
  const confirm = { kind: "turn", intent: { kind: "confirm-draft" } } as const;

  test("勝者を決めるボタンで、勝者を状態に入れる", () => {
    const ops = shapesPlugin.handleIntent!(
      contextWith(),
      { kind: "turn", intent: { kind: "declare-winner", team: 2 } },
      NO_INPUT,
    );
    expect(setStateOf(ops).turn.winner).toBe(2);
  });

  test("下書きを、それぞれのチームの色で塗る命令にして、手番を次のラウンドへ進める", () => {
    const ops = shapesPlugin.handleIntent!(contextWith(declared(1, draft)), confirm, NO_INPUT);
    expect(paintCommandsOf(ops)).toEqual([
      { kind: "paint", boardIndex: 0, keys: [0, 7], color: 1 },
      { kind: "paint", boardIndex: 1, keys: [14], color: 2 },
    ]);
    expect(setStateOf(ops).turn).toEqual({ completedRounds: 1, stage: 0, winner: 0, draft: [] });
  });

  test("形ができたら、得点を足して、使ったマスを消す命令にする", () => {
    const paint = [rowWith({ 7: 1, 14: 1 })];
    const ctx = contextWith(declared(1, [{ team: 1, boardIndex: 0, key: 0 }]), paint);
    const ops = shapesPlugin.handleIntent!(ctx, confirm, NO_INPUT);
    expect(setStateOf(ops).scores).toEqual([1]);
    expect(paintCommandsOf(ops)).toEqual([
      { kind: "paint", boardIndex: 0, keys: [7, 14], color: 0 },
    ]);
  });

  test("形ができた確定は、消えた形を記録に残し、そのマスに残像を出す", () => {
    const paint = [rowWith({ 7: 1, 14: 1 })];
    const ctx = contextWith(declared(1, [{ team: 1, boardIndex: 0, key: 0 }]), paint);
    const after = contextWith(
      setStateOf(shapesPlugin.handleIntent!(ctx, confirm, NO_INPUT)),
      paint,
    );
    expect(after.state.log).toEqual([
      { batch: 1, team: 1, shape: "triple", points: 1, consumed: [0, 7, 14] },
    ]);
    const at = { boardIndex: 0, tile: unitTile(7), tileIndex: 7 };
    expect(shapesPlugin.decorateTile?.(after, at)?.afterimage?.id).toBe("1");
    const elsewhere = { boardIndex: 0, tile: unitTile(8), tileIndex: 8 };
    expect(shapesPlugin.decorateTile?.(after, elsewhere)?.afterimage).toBeUndefined();
    const opponent = { boardIndex: 1, tile: unitTile(7), tileIndex: 7 };
    expect(shapesPlugin.decorateTile?.(after, opponent)?.afterimage).toBeUndefined();
  });

  test("チームの列に、そのチームの記録を新しい順に出す", () => {
    const ctx = contextWith({
      batch: 2,
      log: [
        { batch: 1, team: 1, shape: "triple", points: 1, consumed: [] },
        { batch: 1, team: 2, shape: "cube", points: 2, consumed: [] },
        { batch: 2, team: 1, shape: "plus", points: 3, consumed: [] },
      ],
    });
    const log = shapesPlugin.views?.teamColumn?.(ctx, 0)?.find((node) => node.kind === "log");
    expect(log).toMatchObject({
      entries: [
        { id: "2-0", amount: 3, fresh: true },
        { id: "1-0", amount: 1 },
      ],
    });
    expect(log?.kind === "log" && log.entries[1]?.fresh).toBeUndefined();
  });

  test("勝者を決める前の確定は何もしない", () => {
    expect(shapesPlugin.handleIntent!(contextWith(), confirm, NO_INPUT)).toEqual([]);
  });
});

describe("お邪魔の選択", () => {
  const pending = {
    team: 1,
    effects: { ...NO_EFFECTS, picksLeft: 1 },
    waiting: [],
  };
  const waiting = () => contextWith({ obstacles: [[5, 9], []], pending });

  test("自陣のお邪魔を候補にして、マスを選ばせる", () => {
    expect(shapesPlugin.views?.prompt?.(waiting())).toMatchObject({
      kind: "pick-tile",
      boardIndex: 0,
      candidates: [5, 9],
    });
  });

  test("選ばれたお邪魔を消して、選択待ちを終える", () => {
    const ops = shapesPlugin.handleIntent!(
      waiting(),
      { kind: "pick-obstacle" },
      { kind: "number", value: 9 },
    );
    expect(setStateOf(ops).obstacles[0]).toEqual([5]);
    expect(setStateOf(ops).pending).toBeUndefined();
  });

  test("選択待ちでなければ、候補は出さない", () => {
    expect(shapesPlugin.views?.prompt?.(contextWith())).toBeUndefined();
  });
});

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

describe("段の帯", () => {
  const guide = (ctx: ReturnType<typeof contextWith>) => {
    const [node] = shapesPlugin.views?.guide?.(ctx) ?? [];
    if (node?.kind !== "steps") throw new Error("steps node is missing");
    return node;
  };

  test("勝者を選ぶ・置く・確定・終わりの 4 つの段を並べ、勝者を待つ間は先頭が今の段", () => {
    const node = guide(contextWith());
    expect(node.steps.map(({ icon }) => icon)).toEqual(["dot", "square-plus", "dot", "flag"]);
    expect(node.current).toBe(0);
  });

  test("勝者が決まったら置く段が今の段で、両チームの残りの数を並べる", () => {
    const node = guide(contextWith(declared(2, [{ team: 1, boardIndex: 0, key: 3 }])));
    expect(node.current).toBe(1);
    expect(node.steps[node.current]?.quotas).toEqual([
      { tint: paletteColor(2), total: 3, left: 3 },
      { tint: paletteColor(1), total: 2, left: 1 },
    ]);
  });

  test("お邪魔の選択待ちは、終わりの前の段として、今の段になる", () => {
    const pending = {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    };
    const node = guide(contextWith({ obstacles: [[5], []], pending }));
    expect(node.steps.map(({ icon }) => icon)).toEqual([
      "dot",
      "square-plus",
      "dot",
      "mouse-pointer-click",
      "flag",
    ]);
    expect(node.current).toBe(3);
    expect(node.actions).toEqual([]);
    expect(node.steps[node.current]).toMatchObject({
      label: shapesMessages.pickObstacle,
      tint: paletteColor(1),
    });
  });

  test("選択待ちの間は、選べるお邪魔のマスに candidate を出し、ほかのマスを idle で弱める", () => {
    const pending = {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    };
    const ctx = contextWith({ ...declared(1), obstacles: [[5], []], pending });
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "discouraged", "candidate"]);
    expect(markOf(ctx, 0, 6)).toEqual(["idle"]);
  });

  test("勝ちが決まったら、今の段は最後の段で、優勝のチームを示し、操作は新しいゲームだけになる", () => {
    const node = guide(contextWith({ champion: 2 }));
    expect(node.current).toBe(3);
    expect(node.steps[node.current]).toMatchObject({
      label: shapesMessages.champion(2),
      tint: paletteColor(2),
    });
    expect(node.actions).toMatchObject([{ kind: "button", icon: "play" }]);
  });

  test("盤面の見出しには、手番の操作を出さない", () => {
    expect(shapesPlugin.views?.boardHeader?.(contextWith(declared(1)), 0)).toEqual([]);
  });
});

describe("新しいゲーム", () => {
  test("状態を空に戻し、強制の度合いと点の設定は残し、塗られたマスを消す", () => {
    const scoring = withWinScore(DEFAULT_SCORING, 9);
    const ctx = contextWith(
      { champion: 1, scores: [scoring.winScore, 4], enforcement: "block", scoring },
      [rowWith({ 4: 1 }), rowWith({ 2: 2 })],
    );
    const ops = shapesPlugin.handleIntent!(ctx, { kind: "new-game" }, NO_INPUT);
    expect(setStateOf(ops)).toEqual({ ...emptyShapesState(), enforcement: "block", scoring });
    expect(paintCommandsOf(ops)).toEqual([
      { kind: "paint", boardIndex: 0, keys: [4], color: 0 },
      { kind: "paint", boardIndex: 1, keys: [2], color: 0 },
    ]);
  });
});

describe("置く道具の既定", () => {
  test("自分のルールが選ばれている間は既定の道具になる", () => {
    expect(placeTool.defaultWhenOwnSlotActive).toBe(true);
  });
});

describe("お邪魔のマスへの塗り", () => {
  const paintOn = (keys: number[], color: number) => ({
    port: tileColorPort.id,
    command: { kind: "paint", boardIndex: 0, keys, color },
    origin: "fill",
  });

  test("表示だけの設定なら、お邪魔のマスへの塗りは印だけで通す", () => {
    const ctx = contextWith({ obstacles: [[5], []] });
    expect(shapesPlugin.judge?.(ctx, paintOn([4, 5], 1))).toEqual(deny("hint"));
  });

  test("拒む設定なら、お邪魔のマスへの塗りは通さない", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    expect(shapesPlugin.judge?.(ctx, paintOn([5], 1))).toEqual(deny("block"));
  });

  test("お邪魔でないマスへの塗りと、消す塗りは通す", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    expect(shapesPlugin.judge?.(ctx, paintOn([4], 1))).toEqual(ALLOW);
    expect(shapesPlugin.judge?.(ctx, paintOn([5], 0))).toEqual(ALLOW);
  });

  test("塗り以外の命令には口を出さない", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    const reseed = { port: boardPort.id, command: { kind: "reseed", boardIndex: 0 }, origin: "x" };
    expect(shapesPlugin.judge?.(ctx, reseed)).toEqual(ALLOW);
  });
});

describe("リセット権と設定", () => {
  const granted: ShapesState["reset"] = { status: "granted", holder: 2, rights: [1, 1] };

  test("リセット権があれば、盤面の見出しにチームの色の再配置ボタンを出す", () => {
    const header = shapesPlugin.views?.boardHeader?.(contextWith({ reset: granted }), 1) ?? [];
    expect(header).toEqual([
      expect.objectContaining({
        kind: "button",
        icon: "shuffle",
        intent: { kind: "use-reset", boardIndex: 1 },
        tint: paletteColor(2),
      }),
    ]);
  });

  test("使うと、その盤面の種を引き直す命令を出し、権利を 1 つ使う", () => {
    const ops = shapesPlugin.handleIntent!(
      contextWith({ reset: granted }),
      { kind: "use-reset", boardIndex: 1 },
      NO_INPUT,
    );
    expect(ops).toContainEqual({
      kind: "command",
      port: boardPort.id,
      command: { kind: "reseed", boardIndex: 1 },
    });
    expect(setStateOf(ops).reset.rights).toEqual([1, 0]);
  });

  test("使った盤面の権利は、もう使えない", () => {
    const spent = { ...granted, rights: [1, 0] };
    expect(
      shapesPlugin.handleIntent!(
        contextWith({ reset: spent }),
        { kind: "use-reset", boardIndex: 1 },
        NO_INPUT,
      ),
    ).toEqual([]);
  });

  test("GM の判断を待つ間は、チームごとに権利を渡すボタンを出し、押すと両方の盤面の権利を配る", () => {
    const ctx = contextWith({ reset: { status: "awaiting-gm", holder: 0, rights: [] } });
    const header = shapesPlugin.views?.boardHeader?.(ctx, 0) ?? [];
    expect(header.filter((node) => node.kind === "button" && node.icon === "hand")).toHaveLength(2);
    const ops = shapesPlugin.handleIntent!(ctx, { kind: "grant-reset", team: 1 }, NO_INPUT);
    expect(setStateOf(ops).reset).toEqual({ status: "granted", holder: 1, rights: [1, 1] });
  });

  test("お邪魔のマスを塗らせない設定をトグルで出し、選んだ値を状態に書く", () => {
    const ctx = contextWith();
    const [setting] = shapesPlugin.views?.settings?.(ctx) ?? [];
    expect(setting).toMatchObject({ kind: "toggle", pressed: false });
    const ops = shapesPlugin.handleIntent!(
      ctx,
      { kind: "set-enforcement" },
      { kind: "boolean", value: true },
    );
    expect(setStateOf(ops).enforcement).toBe("block");
  });

  const numberNodesOf = (ctx: ReturnType<typeof contextWith>) =>
    (shapesPlugin.views?.settings?.(ctx) ?? []).flatMap((node) =>
      node.kind === "disclosure" ? node.children : [node],
    );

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
    expect(inputOf(ctx, shapesMessages.shapeNames.hold).value).toBe(6);
    expect(
      SHAPE_IDS.every((id) => inputOf(ctx, shapesMessages.shapeNames[id]).max === SHAPE_POINTS_MAX),
    ).toBe(true);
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
    expect(write(ctx, shapesMessages.shapeNames.plus, 5).scoring).toEqual(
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

describe("形の効果の設定", () => {
  const effectNodesOf = (ctx: ReturnType<typeof contextWith>) => {
    const disclosure = (shapesPlugin.views?.settings?.(ctx) ?? []).find(
      (node) => node.kind === "disclosure" && node.label === shapesMessages.shapeEffects,
    );
    if (disclosure?.kind !== "disclosure") throw new Error("effects disclosure is missing");
    return disclosure.children;
  };

  const rowOf = (ctx: ReturnType<typeof contextWith>, shape: (typeof SHAPE_IDS)[number]) => {
    const node = effectNodesOf(ctx).find(
      (candidate) =>
        candidate.kind === "segmented" && candidate.label === shapesMessages.shapeNames[shape],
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

  test("アイコンをそろえる効果を使う形があるときだけ、ラウンド数の入力を出す", () => {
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
    const node = effectNodesOf(ctx).find((candidate) => candidate.kind === "number");
    if (node?.kind !== "number") throw new Error("rounds input is missing");
    const write = (value: number) =>
      setStateOf(shapesPlugin.handleIntent!(ctx, node.intent, { kind: "number", value }));
    expect(write(5).effectSetup.sameIconRounds).toBe(5);
    expect(write(99).effectSetup.sameIconRounds).toBe(SAME_ICON_ROUNDS_MAX);
  });

  describe("そろえるマス数", () => {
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

    test("アイコンをそろえる効果を使う形があるときだけ出し、既定は盤面のマス数まで (全マス) を見せる", () => {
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

  test("そろえるマス数がマス数未満なら、ルール説明の効果の文にマス数が入る", () => {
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

describe("そろえたアイコンの表示", () => {
  const ICONS = iconsNamed(["a", "b", "c"]);
  const contentAt = (ctx: ReturnType<typeof contextWith>, boardIndex: number, key: number) =>
    shapesPlugin.decorateTile?.(ctx, { boardIndex, tile: unitTile(key), tileIndex: key })?.content;

  const allKeys = Array.from({ length: SIDE * SIDE }, (_, key) => key);

  test("そろえている間は、対象の盤面のそろえるマスだけが同じアイコンになり、もう一方の盤面は変わらない", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 2, keys: allKeys, roundsLeft: 2 }] },
      [],
      ICONS,
    );
    const keys = Array.from({ length: SIDE * SIDE }, (_, key) => key);
    expect(keys.map((key) => contentAt(ctx, 1, key))).toEqual(
      keys.map(() => ({ kind: "resource", index: 2 })),
    );
    expect(keys.map((key) => contentAt(ctx, 0, key))).toEqual(keys.map(() => undefined));
  });

  test("そろえるマスが一部なら、選ばれていないマスは変わらない", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 2, keys: [3, 7], roundsLeft: 2 }] },
      [],
      ICONS,
    );
    expect(allKeys.filter((key) => contentAt(ctx, 1, key) !== undefined)).toEqual([3, 7]);
  });

  test("そろえていないときと、アイコンが無くなったときは、マスの中身を変えない", () => {
    expect(contentAt(contextWith({}, [], ICONS), 0, 0)).toBeUndefined();
    const gone = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 5, keys: [0], roundsLeft: 2 }] },
      [],
      ICONS,
    );
    expect(contentAt(gone, 0, 0)).toBeUndefined();
  });

  test("アイコンの上書きより後、伏せるより前に重なる", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 1, keys: [0], roundsLeft: 1 }] },
      [],
      ICONS,
    );
    const stub = (id: string, layer: "content" | "cover") =>
      erasePlugin(definePlugin({ id, label: id, icon: "hash", layer }));
    const replaced = stub("replaced", "content");
    const covered = stub("covered", "cover");
    const shapes = erasePlugin(shapesPlugin);
    const decorations = new Map<AnyPluginDefinition, TileDecoration | undefined>([
      [replaced, { content: { kind: "resource", index: 0 } }],
      [covered, { content: { kind: "concealed", label: "0" } }],
      [
        shapes,
        shapesPlugin.decorateTile?.(ctx, { boardIndex: 1, tile: unitTile(0), tileIndex: 0 }),
      ],
    ]);
    const contentOf = (plugins: readonly AnyPluginDefinition[]) =>
      inLayerOrder(plugins).reduce(
        (appearance, plugin) => mergeTileAppearance(appearance, decorations.get(plugin) ?? {}),
        EMPTY_TILE_APPEARANCE,
      ).content;
    expect(contentOf([replaced, shapes])).toEqual({ kind: "resource", index: 1 });
    expect(contentOf([shapes, covered, replaced])).toEqual({ kind: "concealed", label: "0" });
  });

  test("残りのラウンド数を、そろえられた盤面のチームの列の記録の後ろに出す", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 0, keys: [0], roundsLeft: 2 }] },
      [],
      ICONS,
    );
    const nodes = shapesPlugin.views?.teamColumn?.(ctx, 1) ?? [];
    expect(nodes.at(-1)).toEqual({
      kind: "counter",
      label: shapesMessages.sameIconLeft,
      value: 2,
    });
    expect(shapesPlugin.views?.teamColumn?.(ctx, 0)).toHaveLength(nodes.length - 1);
  });

  test("形を確定したラウンドの結果は、1 回の書き込みで状態に入る", () => {
    const effectSetup = withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon");
    const painted = [rowWith({ 0: 1, 1: 1, 6: 1 }), rowWith({})];
    const ctx = contextWith(
      { ...declared(1, [{ team: 1, boardIndex: 0, key: 7 }]), effectSetup },
      painted,
      ICONS,
    );
    const ops = shapesPlugin.handleIntent!(
      ctx,
      { kind: "turn", intent: { kind: "confirm-draft" } },
      NO_INPUT,
    );
    expect(ops.filter((op) => op.kind === "set-state")).toHaveLength(1);
    expect(setStateOf(ops).sameIcons).toMatchObject([
      { boardIndex: 1, roundsLeft: effectSetup.sameIconRounds },
    ]);
  });
});
