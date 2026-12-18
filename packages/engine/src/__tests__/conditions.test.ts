import type { Condition } from "@any-bingo/contract/condition.ts";
import { describe, expect, test } from "vite-plus/test";

import { isSatisfied, remedyFor, remediesFor, unmetConditions } from "#/conditions.ts";
import { boardsOfRects, gridBoards } from "#/testing/boards.ts";
import { TWO_TEAMS_WITH_SPARE_COLOR } from "#/testing/harness.ts";

const facts = (boards = gridBoards({ size: 5, count: 1 })) => ({
  boards,
  teams: TWO_TEAMS_WITH_SPARE_COLOR,
});

describe("条件の判定", () => {
  test("盤面の枚数が合っていれば満たす", () => {
    const two = facts(gridBoards({ size: 5, count: 2 }));
    expect(isSatisfied({ kind: "board-count", equals: 2 }, two)).toBe(true);
    expect(isSatisfied({ kind: "board-count", equals: 1 }, two)).toBe(false);
  });

  test("盤面の大きさは、候補の中にあるか、下限以上なら満たす", () => {
    expect(isSatisfied({ kind: "board-size", oneOf: [5, 7, 9] }, facts())).toBe(true);
    expect(isSatisfied({ kind: "board-size", oneOf: [7, 9] }, facts())).toBe(false);
    expect(isSatisfied({ kind: "board-size-at-least", min: 5 }, facts())).toBe(true);
    expect(isSatisfied({ kind: "board-size-at-least", min: 6 }, facts())).toBe(false);
  });

  test("すべてのマスが 1x1 のときだけ unit-cells を満たす", () => {
    const merged = boardsOfRects(2, [[{ x: 0, y: 0, width: 2, height: 1 }]]);
    expect(isSatisfied({ kind: "unit-cells" }, facts())).toBe(true);
    expect(isSatisfied({ kind: "unit-cells" }, facts(merged))).toBe(false);
  });

  test("チーム数と盤面ごとの種は、事実と一致するときだけ満たす", () => {
    expect(isSatisfied({ kind: "team-count", equals: 2 }, facts())).toBe(true);
    expect(isSatisfied({ kind: "team-count", equals: 3 }, facts())).toBe(false);
    expect(isSatisfied({ kind: "per-board-seed" }, facts())).toBe(false);
    expect(
      isSatisfied({ kind: "per-board-seed" }, facts(gridBoards({ size: 5, perBoardSeed: true }))),
    ).toBe(true);
  });

  test("中身を空から始める設定のときだけ empty-contents を満たし、直し方は設定を空にすること", () => {
    const empty = facts(gridBoards({ size: 5, contents: "empty" }));
    expect(isSatisfied({ kind: "empty-contents" }, empty)).toBe(true);
    expect(isSatisfied({ kind: "empty-contents" }, facts())).toBe(false);
    expect(remedyFor({ kind: "empty-contents" }, facts())).toEqual({ kind: "use-empty-contents" });
  });

  test("満たしていない条件だけを一覧にする", () => {
    const conditions: Condition[] = [
      { kind: "board-count", equals: 1 },
      { kind: "team-count", equals: 3 },
    ];
    expect(unmetConditions(conditions, facts())).toEqual([{ kind: "team-count", equals: 3 }]);
  });
});

describe("条件の直し方", () => {
  test.each<[Condition, ReturnType<typeof remedyFor>]>([
    [
      { kind: "board-count", equals: 2 },
      { kind: "set-board-count", count: 2 },
    ],
    [
      { kind: "board-size", oneOf: [3, 9] },
      { kind: "set-board-size", size: 3 },
    ],
    [
      { kind: "board-size-at-least", min: 7 },
      { kind: "set-board-size", size: 7 },
    ],
    [{ kind: "unit-cells" }, { kind: "use-default-layout" }],
    [
      { kind: "team-count", equals: 3 },
      { kind: "set-team-count", count: 3 },
    ],
    [{ kind: "per-board-seed" }, { kind: "use-per-board-seed" }],
  ])("%j は %j で満たせる", (condition, remedy) => {
    expect(remedyFor(condition, facts())).toEqual(remedy);
  });

  test("盤面の大きさは、今の大きさに最も近い候補へ寄せる", () => {
    expect(
      remedyFor({ kind: "board-size", oneOf: [5, 7, 9] }, facts(gridBoards({ size: 8 }))),
    ).toEqual({
      kind: "set-board-size",
      size: 7,
    });
  });

  test("下限を満たしている大きさは、直し方として今の大きさを返す", () => {
    expect(remedyFor({ kind: "board-size-at-least", min: 3 }, facts())).toEqual({
      kind: "set-board-size",
      size: 5,
    });
  });

  test("満たしていない条件の直し方だけを集める", () => {
    expect(
      remediesFor(
        [
          { kind: "board-count", equals: 1 },
          { kind: "board-count", equals: 2 },
        ],
        facts(),
      ),
    ).toEqual([{ kind: "set-board-count", count: 2 }]);
  });
});
