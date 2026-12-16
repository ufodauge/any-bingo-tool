import { paletteColor } from "@any-bingo/contract/color.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { FlowStep, ViewNode } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import type { TurnIntent } from "#/turn/controls.ts";
import { confirmDraft, declareWinner, toggleDraft } from "#/turn/flow.ts";
import {
  clearPaintCommands,
  finishedStep,
  guideNode,
  turnFlow,
  type Flow,
  type Tail,
} from "#/turn/guide.ts";
import { OTHELLO_TURN_PLAN, SHAPE_TURN_PLAN } from "#/turn/plan.ts";
import { emptyTurnState } from "#/turn/state.ts";

const TEAMS: TeamsQuery = { teamCount: 2, colorOwners: [1, 2] };

const entry = (team: number, key: number, boardIndex = 0) => ({ team, boardIndex, key });

const flowOf = (plan: typeof OTHELLO_TURN_PLAN, turn = emptyTurnState()) =>
  turnFlow({ plan, turn, teams: TEAMS, wrap: (intent: TurnIntent) => intent });

const iconsOf = (flow: Flow<TurnIntent>) => flow.steps.map(({ icon }) => icon);

const buttonsOf = (step: FlowStep<TurnIntent> | undefined): ViewNode<TurnIntent>[] => [
  ...(step?.actions ?? []),
];

describe("オセロ風の段の列", () => {
  const plan = OTHELLO_TURN_PLAN;

  test("勝者を選ぶ・置く・確定・置く・確定の 5 つの段が並ぶ", () => {
    expect(iconsOf(flowOf(plan))).toEqual([
      "crown",
      "square-plus",
      "check",
      "square-plus",
      "check",
    ]);
  });

  test("勝者を待つ間は、先頭の段が今の段で、勝ちのボタンをチームの色で持つ", () => {
    const flow = flowOf(plan);
    expect(flow.current).toBe(0);
    expect(buttonsOf(flow.steps[0])).toMatchObject([
      { icon: "crown", tint: paletteColor(1), intent: { kind: "declare-winner", team: 1 } },
      { icon: "crown", tint: paletteColor(2), intent: { kind: "declare-winner", team: 2 } },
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

  test("置く段の確定は目立たず、確定の段の確定は目立ち、どちらも Enter に結ぶ", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const confirmOf = (step: FlowStep<TurnIntent> | undefined) =>
      buttonsOf(step).find((node) => node.kind === "button" && node.icon === "check");
    expect(confirmOf(flowOf(plan, won).steps[1])).toMatchObject({
      prominence: "quiet",
      hotkey: "enter",
    });
    expect(confirmOf(flowOf(plan, won).steps[2])).toMatchObject({
      prominence: "default",
      hotkey: "enter",
    });
  });

  test("下書きが空のときは、下書きを消すボタンを押せない", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const discard = (turn: typeof won) =>
      buttonsOf(flowOf(plan, turn).steps[1]).find(
        (node) => node.kind === "button" && node.icon === "eraser",
      );
    expect(discard(won)).toMatchObject({ disabled: true });
    expect(discard(toggleDraft(plan, won, TEAMS, entry(1, 1)))).toMatchObject({ disabled: false });
  });
});

describe("形づくりの段の列", () => {
  const plan = SHAPE_TURN_PLAN;

  test("勝者を選ぶ・置く・確定の 3 つの段で、置く段に両チームの残りが並ぶ", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const flow = flowOf(plan, toggleDraft(plan, won, TEAMS, entry(2, 3, 1)));
    expect(iconsOf(flow)).toEqual(["crown", "square-plus", "check"]);
    expect(flow.steps[1]?.quotas).toEqual([
      { tint: paletteColor(1), total: 2, left: 2 },
      { tint: paletteColor(2), total: 1, left: 0 },
    ]);
    expect(flow.steps[1]?.tint).toBeUndefined();
  });

  test("両チームが使い切るまでは置く段が今の段で、使い切ると確定の段になる", () => {
    const won = declareWinner(plan, emptyTurnState(), 1);
    const loserDone = toggleDraft(plan, won, TEAMS, entry(2, 3, 1));
    expect(flowOf(plan, loserDone).current).toBe(1);
    const allDone = toggleDraft(
      plan,
      toggleDraft(plan, loserDone, TEAMS, entry(1, 1)),
      TEAMS,
      entry(1, 2),
    );
    expect(flowOf(plan, allDone).current).toBe(2);
  });
});

describe("帯の終わり", () => {
  const plan = SHAPE_TURN_PLAN;
  const flow = flowOf(plan);
  const end = finishedStep<TurnIntent>({
    label: "終わり",
    tint: paletteColor(1),
    newGame: { kind: "discard-draft" },
  });
  const pick: FlowStep<TurnIntent> = { icon: "hand", label: "選ぶ", quotas: [], actions: [] };

  test("終わりの段は最後に並び、新しいゲームのボタンを持つ", () => {
    const tail: Tail<TurnIntent>[] = [{ step: end, reached: false }];
    const node = guideNode(flow, tail);
    expect(node).toMatchObject({ kind: "steps", current: 0 });
    expect(node.kind === "steps" && node.steps.at(-1)).toMatchObject({
      icon: "flag",
      actions: [{ icon: "play", label: "新しいゲーム" }],
    });
  });

  test("終わりに着いたら、今の段が終わりの段になる", () => {
    expect(guideNode(flow, [{ step: end, reached: true }])).toMatchObject({ current: 3 });
  });

  test("終わりの段などに着いたら、手番の段の残りは使い切ったことにする", () => {
    const node = guideNode(flow, [{ step: end, reached: true }]);
    expect(node.kind === "steps" && node.steps[1]?.quotas.map(({ left }) => left)).toEqual([0, 0]);
  });

  test("選択待ちの段が先に着いていれば、今の段はその段になる", () => {
    const node = guideNode(flow, [
      { step: pick, reached: true },
      { step: end, reached: false },
    ]);
    expect(node).toMatchObject({ current: 3 });
    expect(node.kind === "steps" && node.steps).toHaveLength(5);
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
