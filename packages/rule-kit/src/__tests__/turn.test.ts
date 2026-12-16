import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { paletteColor } from "@any-bingo/contract/color.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { describe, expect, test } from "vite-plus/test";

import { applyTurnIntent, draftMarkAt, paintCommandsOf, turnControls } from "#/turn/controls.ts";
import {
  canDraft,
  confirmDraft,
  declareWinner,
  isFirstRound,
  phaseOf,
  placementLimitOf,
  placementsLeftOf,
  teamOfRole,
  toggleDraft,
} from "#/turn/flow.ts";
import { OTHELLO_TURN_PLAN, SHAPE_TURN_PLAN } from "#/turn/plan.ts";
import { emptyTurnState, turnStateCodec } from "#/turn/state.ts";

const TEAMS: TeamsQuery = { teamCount: 2, colorOwners: [1, 2, 0] };

const entry = (team: number, key: number, boardIndex = 0) => ({ team, boardIndex, key });

describe("手番の状態", () => {
  test("バイト列に書いて読むと同じになる", () => {
    const turn = {
      completedRounds: 3,
      stage: 1,
      winner: 2,
      draft: [entry(2, 7), entry(2, 8, 1)],
    };
    const bytes = Uint8Array.from(encodeToBytes(turnStateCodec, turn));
    expect(decodeFromBytes(turnStateCodec, bytes)).toEqual(turn);
  });

  test("始めは勝者を待ち、最初のラウンドの前", () => {
    const turn = emptyTurnState();
    expect(phaseOf(OTHELLO_TURN_PLAN, turn).kind).toBe("awaiting-winner");
    expect(isFirstRound(turn)).toBe(true);
    expect(placementLimitOf(OTHELLO_TURN_PLAN, turn, TEAMS, 1)).toBe(0);
  });
});

describe("オセロ風の手番", () => {
  const plan = OTHELLO_TURN_PLAN;

  test("勝者が 2 マス、確定の後に敗者が 1 マスまで置ける", () => {
    const won = declareWinner(plan, emptyTurnState(), 2);
    expect(teamOfRole(won, TEAMS, "loser")).toBe(1);
    expect([1, 2].map((team) => placementLimitOf(plan, won, TEAMS, team))).toEqual([1 - 1, 2]);
    const { turn: second } = confirmDraft(plan, won);
    expect([1, 2].map((team) => placementLimitOf(plan, second, TEAMS, team))).toEqual([1, 0]);
  });

  test("手数を残したままでも確定できる", () => {
    const won = toggleDraft(plan, declareWinner(plan, emptyTurnState(), 1), TEAMS, entry(1, 4));
    const { turn, confirmed } = confirmDraft(plan, won);
    expect(confirmed).toEqual([entry(1, 4)]);
    expect(turn.draft).toEqual([]);
    expect(turn.stage).toBe(1);
  });

  test("敗者の確定でラウンドが終わり、勝者を待つ状態に戻る", () => {
    const afterWinner = confirmDraft(plan, declareWinner(plan, emptyTurnState(), 1)).turn;
    const { turn } = confirmDraft(plan, afterWinner);
    expect(turn).toEqual({ completedRounds: 1, stage: 0, winner: 0, draft: [] });
    expect(isFirstRound(turn)).toBe(false);
  });

  test("上限を超える下書きは増えず、同じマスをもう一度選ぶと外れる", () => {
    let turn = declareWinner(plan, emptyTurnState(), 1);
    turn = toggleDraft(plan, turn, TEAMS, entry(1, 1));
    turn = toggleDraft(plan, turn, TEAMS, entry(1, 2));
    expect(canDraft(plan, turn, TEAMS, entry(1, 3))).toBe(false);
    expect(toggleDraft(plan, turn, TEAMS, entry(1, 3)).draft).toHaveLength(2);
    expect(placementsLeftOf(plan, turn, TEAMS, 1)).toBe(0);
    expect(toggleDraft(plan, turn, TEAMS, entry(1, 1)).draft).toEqual([entry(1, 2)]);
  });

  test("手番でないチームは置けない", () => {
    const turn = declareWinner(plan, emptyTurnState(), 1);
    expect(canDraft(plan, turn, TEAMS, entry(2, 1))).toBe(false);
  });

  test("勝者を宣言できるのは、勝者を待っているときだけ", () => {
    const turn = declareWinner(plan, emptyTurnState(), 1);
    expect(declareWinner(plan, turn, 2).winner).toBe(1);
  });
});

describe("形づくりの手番", () => {
  const plan = SHAPE_TURN_PLAN;

  test("勝者が 2 マス、敗者が 1 マスを同じ段で置き、確定 1 回でラウンドが終わる", () => {
    const turn = declareWinner(plan, emptyTurnState(), 1);
    expect([1, 2].map((team) => placementLimitOf(plan, turn, TEAMS, team))).toEqual([2, 1]);
    const drafted = toggleDraft(plan, turn, TEAMS, entry(2, 5, 1));
    const done = confirmDraft(plan, drafted);
    expect(done.confirmed).toEqual([entry(2, 5, 1)]);
    expect(done.turn.completedRounds).toBe(1);
    expect(done.turn.winner).toBe(0);
  });
});

describe("操作と画面", () => {
  const plan = OTHELLO_TURN_PLAN;

  test("勝者を待っている間は、チームごとの勝ちボタンを出す", () => {
    const nodes = turnControls({
      plan,
      turn: emptyTurnState(),
      teams: TEAMS,
      wrap: (intent) => intent,
    });
    expect(nodes).toMatchObject([
      {
        kind: "button",
        icon: "crown",
        tint: paletteColor(1),
        intent: { kind: "declare-winner", team: 1 },
      },
      {
        kind: "button",
        icon: "crown",
        tint: paletteColor(2),
        intent: { kind: "declare-winner", team: 2 },
      },
    ]);
  });

  test("置く段では、チームごとの残り手数と、下書きを消す・確定するボタンを出す", () => {
    const turn = declareWinner(plan, emptyTurnState(), 1);
    const nodes = turnControls({ plan, turn, teams: TEAMS, wrap: (intent) => intent });
    expect(nodes).toMatchObject([
      { kind: "counter", value: 2, mark: paletteColor(1) },
      { kind: "counter", value: 0, mark: paletteColor(2) },
      { kind: "button", icon: "eraser", disabled: true },
      { kind: "button", icon: "check" },
    ]);
  });

  test("確定の意図は、確定したマスと次の状態を返す", () => {
    const turn = toggleDraft(plan, declareWinner(plan, emptyTurnState(), 1), TEAMS, entry(1, 4));
    const result = applyTurnIntent(plan, turn, { kind: "confirm-draft" });
    expect(result.confirmed).toEqual([entry(1, 4)]);
    expect(applyTurnIntent(plan, turn, { kind: "discard-draft" }).turn.draft).toEqual([]);
  });

  test("下書きのマスには下書きの印を付ける", () => {
    const turn = toggleDraft(plan, declareWinner(plan, emptyTurnState(), 1), TEAMS, entry(1, 4));
    expect(draftMarkAt(turn, 0, 4)).toBe("draft");
    expect(draftMarkAt(turn, 0, 5)).toBeUndefined();
  });

  test("確定したマスは、チームごと・盤面ごとにまとめて、チームの代表色で塗る", () => {
    expect(paintCommandsOf([entry(1, 1), entry(1, 2), entry(2, 3, 1)], TEAMS)).toEqual([
      { kind: "paint", boardIndex: 0, keys: [1, 2], color: 1 },
      { kind: "paint", boardIndex: 1, keys: [3], color: 2 },
    ]);
  });

  test("色を持たないチームのマスは塗らない", () => {
    expect(paintCommandsOf([entry(1, 1)], { teamCount: 2, colorOwners: [2] })).toEqual([]);
  });
});
