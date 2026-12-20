import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  contextWith,
  declared,
  paintCommandsOf,
  rowWith,
  setStateOf,
  unitTile,
} from "#/__tests__/support.ts";
import { shapesPlugin } from "#/plugin.ts";
import { DEFAULT_SCORING, withWinScore } from "#/scoring.ts";
import { emptyShapesState, NO_EFFECTS } from "#/state.ts";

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
