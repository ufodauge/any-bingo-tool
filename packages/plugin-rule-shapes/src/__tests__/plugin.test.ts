import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { paletteColor } from "@any-bingo/contract/color.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { ALLOW, deny, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, erasePlugin, provide } from "@any-bingo/contract/plugin.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { SIDE } from "#/__tests__/support.ts";
import { shapesPlugin } from "#/plugin.ts";
import { emptyShapesState, shapesStateCodec, type ShapesState } from "#/state.ts";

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

const contextWith = (state: Partial<ShapesState> = {}, paint: number[][] = []) =>
  createHarness({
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
      pending: {
        team: 1,
        effects: { picksLeft: 1, clearsObstacles: true, diamondCenters: [7], pluses: 1 },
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

  test("勝者は 2 マス、敗者は 1 マスまでしか入れない", () => {
    const winnerFull = contextWith(
      declared(1, [
        { team: 1, boardIndex: 0, key: 1 },
        { team: 1, boardIndex: 0, key: 2 },
      ]),
    );
    expect(click(winnerFull, 0, 3)).toEqual([]);
    expect(setStateOf(click(winnerFull, 1, 3)).turn.draft).toHaveLength(3);
    const loserFull = contextWith(declared(1, [{ team: 2, boardIndex: 1, key: 1 }]));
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
      effects: { picksLeft: 1, clearsObstacles: false, diamondCenters: [], pluses: 0 },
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

  test("勝者を決める前の確定は何もしない", () => {
    expect(shapesPlugin.handleIntent!(contextWith(), confirm, NO_INPUT)).toEqual([]);
  });

  test("下書きを消すボタンで、下書きだけを空にする", () => {
    const ops = shapesPlugin.handleIntent!(
      contextWith(declared(1, draft)),
      { kind: "turn", intent: { kind: "discard-draft" } },
      NO_INPUT,
    );
    expect(setStateOf(ops).turn).toMatchObject({ winner: 1, draft: [] });
  });
});

describe("お邪魔の選択", () => {
  const pending = {
    team: 1,
    effects: { picksLeft: 1, clearsObstacles: false, diamondCenters: [], pluses: 0 },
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
    const ctx = contextWith({
      ...declared(1, [{ team: 1, boardIndex: 0, key: 3 }]),
      obstacles: [[5], []],
      invincible: [[], [8]],
    });
    expect(markOf(ctx, 0, 3)).toEqual(["draft"]);
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "discouraged"]);
    expect(markOf(ctx, 1, 8)).toEqual(["invincible"]);
    expect(markOf(ctx, 0, 6)).toBeUndefined();
  });

  test("拒む設定では、お邪魔のマスに置けない印を付ける", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "unavailable"]);
  });

  test("チームの欄に、そのチームの得点を出す", () => {
    const ctx = contextWith({ scores: [7, 3] });
    expect(shapesPlugin.views?.teamColumn?.(ctx, 1)).toEqual([
      { kind: "counter", label: "得点", value: 3, mark: paletteColor(2) },
    ]);
  });

  test("勝者が決まったら、盤面の見出しに勝者を示す", () => {
    const header = shapesPlugin.views?.boardHeader?.(contextWith({ champion: 2 }), 0) ?? [];
    expect(header).toEqual([{ kind: "swatch", label: "チーム 2 の優勝", color: paletteColor(2) }]);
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

  test("強制の度合いを設定に出し、選んだ値を状態に書く", () => {
    const ctx = contextWith();
    const [setting] = shapesPlugin.views?.settings?.render(ctx) ?? [];
    expect(setting).toMatchObject({ kind: "segmented", selected: 0 });
    const ops = shapesPlugin.handleIntent!(
      ctx,
      { kind: "set-enforcement" },
      { kind: "number", value: 1 },
    );
    expect(setStateOf(ops).enforcement).toBe("block");
    expect(shapesPlugin.views?.settings?.group).toBe("rule");
  });
});
