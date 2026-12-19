import { paletteColor } from "@any-bingo/contract/color.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { FlowStep } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import { ruleKitMessages } from "#/messages.ts";
import type { TurnIntent } from "#/turn/controls.ts";
import { confirmDraft, declareWinner, toggleDraft } from "#/turn/flow.ts";
import {
  clearPaintCommands,
  composeGuide,
  finishedTail,
  guideNode,
  turnFlow,
  type Guide,
} from "#/turn/guide.ts";
import { OTHELLO_TURN_PLAN, SHAPE_TURN_PLAN } from "#/turn/plan.ts";
import { emptyTurnState } from "#/turn/state.ts";

const TEAMS: TeamsQuery = { teamCount: 2, colorOwners: [1, 2] };

const entry = (team: number, key: number, boardIndex = 0) => ({ team, boardIndex, key });

const flowOf = (plan: typeof OTHELLO_TURN_PLAN, turn = emptyTurnState()) =>
  turnFlow({ plan, turn, teams: TEAMS, wrap: (intent: TurnIntent) => intent });

const iconsOf = (flow: Guide<TurnIntent>) => flow.steps.map(({ icon }) => icon);

const labelsOf = (flow: Guide<TurnIntent>) => flow.steps.map(({ label }) => label);

const placeStepOf = (subject: string, limit: number): string =>
  ruleKitMessages.placeStep([{ subject, limit }]);

describe("オセロ風の段の列", () => {
  const plan = OTHELLO_TURN_PLAN;

  test("勝者を選ぶ・置く・確定・置く・確定の 5 つの段が並ぶ", () => {
    expect(iconsOf(flowOf(plan))).toEqual(["dot", "square-plus", "dot", "square-plus", "dot"]);
  });

  test("段の印は、押せるボタンのアイコン (王冠・チェック・消しゴム) を持たない", () => {
    const icons = [OTHELLO_TURN_PLAN, SHAPE_TURN_PLAN].flatMap((plan) => iconsOf(flowOf(plan)));
    expect(icons).not.toContain("crown");
    expect(icons).not.toContain("check");
    expect(icons).not.toContain("eraser");
  });

  test("段の名前は、その段ですることを 1 行で言う", () => {
    const won = declareWinner(plan, emptyTurnState(), 2);
    expect(labelsOf(flowOf(plan))).toEqual([
      ruleKitMessages.declareWinnerStep,
      placeStepOf(ruleKitMessages.roleSubject("winner"), 2),
      ruleKitMessages.confirmStep,
      placeStepOf(ruleKitMessages.roleSubject("loser"), 1),
      ruleKitMessages.confirmStep,
    ]);
    expect(
      labelsOf(flowOf(plan, won))
        .filter((label) => label !== ruleKitMessages.confirmStep)
        .slice(1),
    ).toEqual([
      placeStepOf(ruleKitMessages.teamSubject(2), 2),
      placeStepOf(ruleKitMessages.teamSubject(1), 1),
    ]);
  });

  test("勝者を待つ間は、先頭の段が今の段で、勝ちのボタンをチームの色で持つ", () => {
    const flow = flowOf(plan);
    expect(flow.current).toBe(0);
    expect(flow.actions).toMatchObject([
      {
        icon: "crown",
        tint: paletteColor(1),
        prominence: "default",
        intent: { kind: "declare-winner", team: 1 },
      },
      {
        icon: "crown",
        tint: paletteColor(2),
        prominence: "default",
        intent: { kind: "declare-winner", team: 2 },
      },
    ]);
  });

  test("勝者が決まると、置く段が今の段になり、勝者の色で手数の残りを示す", () => {
    const flow = flowOf(plan, declareWinner(plan, emptyTurnState(), 2));
    expect(flow.current).toBe(1);
    expect(flow.steps[1]).toMatchObject({
      tint: paletteColor(2),
      quotas: [{ tint: paletteColor(2), total: 2, left: 2 }],
    });
    expect(flow.steps[3]).toMatchObject({
      tint: paletteColor(1),
      quotas: [{ tint: paletteColor(1), total: 1, left: 1 }],
    });
  });

  test("勝者が決まる前の置く段は、色を持たない", () => {
    expect(flowOf(plan).steps[1]).toMatchObject({ tint: undefined, quotas: [{ tint: undefined }] });
  });

  test("置くたびに残りが減り、使い切ると確定の段が今の段になる", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const one = toggleDraft(plan, won, TEAMS, entry(1, 1));
    expect(flowOf(plan, one).steps[1]?.quotas[0]?.left).toBe(1);
    expect(flowOf(plan, one).current).toBe(1);
    const two = toggleDraft(plan, one, TEAMS, entry(1, 2));
    expect(flowOf(plan, two).steps[1]?.quotas[0]?.left).toBe(0);
    expect(flowOf(plan, two).current).toBe(2);
  });

  test("使い切った下書きを 1 つ外すと、置く段に戻る", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const full = toggleDraft(plan, toggleDraft(plan, won, TEAMS, entry(1, 1)), TEAMS, entry(1, 2));
    expect(flowOf(plan, toggleDraft(plan, full, TEAMS, entry(1, 2))).current).toBe(1);
  });

  test("勝者の確定の後は、敗者の置く段が今の段で、勝者の段は済んでいる", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const flow = flowOf(plan, confirmDraft(plan, won).turn);
    expect(flow.current).toBe(3);
    expect(flow.steps[1]?.quotas[0]?.left).toBe(0);
    expect(flow.steps[3]?.quotas[0]).toMatchObject({ tint: paletteColor(2), total: 1, left: 1 });
  });

  test("置く間の確定は目立たず、使い切ると確定が目立ち、どちらも Enter に結ぶ", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const used = toggleDraft(plan, toggleDraft(plan, won, TEAMS, entry(1, 1)), TEAMS, entry(1, 2));
    expect(flowOf(plan, won).actions).toMatchObject([
      { icon: "check", prominence: "quiet", hotkey: "enter" },
    ]);
    expect(flowOf(plan, used).actions).toMatchObject([
      { icon: "check", prominence: "default", hotkey: "enter" },
    ]);
  });

  test("押せる操作は今の段のものだけで、下書きを消すボタンは無い", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const drafted = toggleDraft(plan, won, TEAMS, entry(1, 1));
    const icons = [emptyTurnState(), won, drafted].flatMap((turn) =>
      flowOf(plan, turn).actions.map((node) => node.kind === "button" && node.icon),
    );
    expect(icons).not.toContain("eraser");
    expect(flowOf(plan, won).actions).toHaveLength(1);
  });
});

describe("形づくりの段の列", () => {
  const plan = SHAPE_TURN_PLAN;

  test("勝者を選ぶ・置く・確定の 3 つの段で、置く段に両チームの残りが並ぶ", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const flow = flowOf(plan, toggleDraft(plan, won, TEAMS, entry(2, 3, 1)));
    expect(iconsOf(flow)).toEqual(["dot", "square-plus", "dot"]);
    expect(flow.steps[1]?.quotas).toEqual([
      { tint: paletteColor(1), total: 3, left: 3 },
      { tint: paletteColor(2), total: 2, left: 1 },
    ]);
    expect(flow.steps[1]?.tint).toBeUndefined();
  });

  test("両チームが使い切るまでは置く段が今の段で、使い切ると確定の段になる", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const loserDone = [entry(2, 3, 1), entry(2, 4, 1)].reduce(
      (turn, drafted) => toggleDraft(plan, turn, TEAMS, drafted),
      won,
    );
    expect(flowOf(plan, loserDone).current).toBe(1);
    const allDone = [entry(1, 1), entry(1, 2), entry(1, 4)].reduce(
      (turn, drafted) => toggleDraft(plan, turn, TEAMS, drafted),
      loserDone,
    );
    expect(flowOf(plan, allDone).current).toBe(2);
  });
});

describe("帯の終わり", () => {
  const plan = SHAPE_TURN_PLAN;
  const flow = flowOf(plan);
  const newGame: TurnIntent = { kind: "confirm-draft" };
  const tailEnd = (reached: boolean) =>
    finishedTail<TurnIntent>({ label: "終わり", tint: paletteColor(1), reached, newGame });
  const pick: FlowStep = { icon: "hand", label: "選ぶ", quotas: [] };

  test("終わりの段は最後に並ぶが、着くまでは手番の操作のままで、新しいゲームは出ない", () => {
    const guide = composeGuide(flow, [tailEnd(false)]);
    expect(guideNode(guide)).toMatchObject({ kind: "steps", current: 0 });
    expect(guide.steps.at(-1)).toMatchObject({ icon: "flag" });
    expect(guide.actions).toMatchObject([{ icon: "crown" }, { icon: "crown" }]);
  });

  test("終わりに着いたら、今の段が終わりの段になり、操作は新しいゲームだけになる", () => {
    const guide = composeGuide(flow, [tailEnd(true)]);
    expect(guide.current).toBe(3);
    expect(guide.actions).toMatchObject([
      { icon: "play", label: ruleKitMessages.newGame, intent: newGame },
    ]);
  });

  test("終わりの段などに着いたら、手番の段の残りは使い切ったことにする", () => {
    const guide = composeGuide(flow, [tailEnd(true)]);
    expect(guide.steps[1]?.quotas.map(({ left }) => left)).toEqual([0, 0]);
  });

  test("選択待ちの段が先に着いていれば、今の段はその段で、押せる操作は無い", () => {
    const guide = composeGuide(flow, [{ step: pick, reached: true, actions: [] }, tailEnd(false)]);
    expect(guide).toMatchObject({ current: 3, actions: [] });
    expect(guide.steps).toHaveLength(5);
  });
});

describe("盤面を空に戻す", () => {
  test("塗られたマスだけを、盤面ごとに消す命令にする", () => {
    expect(clearPaintCommands([[0, 2, 0, 1], [0, 0], [3]])).toEqual([
      { kind: "paint", boardIndex: 0, keys: [1, 3], color: 0 },
      { kind: "paint", boardIndex: 2, keys: [0], color: 0 },
    ]);
  });
});
