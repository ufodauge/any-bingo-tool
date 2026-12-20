import { describe, expect, test } from "vite-plus/test";

import {
  click,
  contextWith,
  declared,
  placeTool,
  rowWith,
  setStateOf,
} from "#/__tests__/support.ts";
import { NO_EFFECTS } from "#/state.ts";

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

describe("置く道具の既定", () => {
  test("自分のルールが選ばれている間は既定の道具になる", () => {
    expect(placeTool.defaultWhenOwnSlotActive).toBe(true);
  });
});
