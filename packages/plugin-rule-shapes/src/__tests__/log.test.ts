import { describe, expect, test } from "vite-plus/test";

import { positionOf, rulesWith, SIDE } from "#/__tests__/support.ts";
import { keyAt } from "#/grid.ts";
import { resumeAfterPick, settleRound } from "#/settle.ts";
import {
  BATCH_MODULO,
  emptyShapesState,
  freshSettlementsOf,
  LOG_MAX,
  withNextBatch,
  withSettlements,
} from "#/state.ts";

const keyOf = (x: number, y: number) => keyAt(SIDE, { x, y });

describe("記録", () => {
  test("消えた形ごとに、チーム・形・点・消えたマスを残す", () => {
    const settled = settleRound(rulesWith(), positionOf([["#", ".#", "..#"], []]), [1]);
    expect(settled.state.log).toEqual([
      {
        batch: 1,
        team: 1,
        shape: "triple",
        points: 1,
        consumed: [keyOf(0, 0), keyOf(1, 1), keyOf(2, 2)],
      },
    ]);
  });

  test("形ができなかった確定は、新しい記録を足さず、直前の記録を新しいものとして扱わない", () => {
    const first = settleRound(rulesWith(), positionOf([["#", ".#", "..#"], []]), [1]);
    const second = settleRound(rulesWith(), { ...first, colors: first.colors }, [1]);
    expect(second.state.log).toEqual(first.state.log);
    expect(freshSettlementsOf(first.state)).toHaveLength(1);
    expect(freshSettlementsOf(second.state)).toEqual([]);
  });

  test("ホールドの中央は残るので、消えたマスに入れない", () => {
    const settled = settleRound(rulesWith(), positionOf([["#.#", "###", "#.#"], []]), [1]);
    const hold = settled.state.log.find(({ shape }) => shape === "hold");
    expect(hold?.consumed).not.toContain(keyOf(1, 1));
    expect(hold?.consumed).toHaveLength(6);
  });

  test("1 回の確定で複数の形が消えたら、同じ回の記録として並べる", () => {
    const settled = settleRound(
      rulesWith(),
      positionOf([
        ["##...x", "##"],
        ["##", "##"],
      ]),
      [1, 2],
    );
    const waiting = settled.state;
    expect(waiting.log.map(({ team }) => team)).toEqual([1]);
    const resumed = resumeAfterPick(rulesWith(), settled, keyOf(5, 0));
    expect(resumed.state.log.map(({ team }) => team)).toEqual([1, 2]);
    expect(new Set(freshSettlementsOf(resumed.state).map(({ batch }) => batch)).size).toBe(1);
    expect(freshSettlementsOf(resumed.state).map(({ team }) => team)).toEqual([2]);
  });

  test("残す数には上限があり、古いものから落とす", () => {
    const settlements = Array.from({ length: LOG_MAX + 3 }, (_, i) => ({
      team: 1,
      shape: "triple" as const,
      points: i % 5,
      consumed: [],
    }));
    const state = withSettlements(withNextBatch(emptyShapesState()), settlements);
    expect(state.log).toHaveLength(LOG_MAX);
    expect(state.log[0]?.points).toBe(3 % 5);
  });

  test("回の番号は一巡したら 0 に戻る", () => {
    const last = { ...emptyShapesState(), batch: BATCH_MODULO - 1 };
    expect(withNextBatch(last).batch).toBe(0);
  });
});
