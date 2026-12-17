import type { ColorRef } from "@any-bingo/contract/color.ts";
import type { KeyedRows } from "@any-bingo/contract/keyed.ts";
import { NO_TEAM, teamNumbersOf, type TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { paintCommand, type TileColorCommand } from "@any-bingo/contract/ports/tileColor.ts";
import type { FlowStep, StepQuota, ViewNode } from "@any-bingo/contract/view.ts";

import { ruleKitMessages } from "#/messages.ts";
import { teamColorRef } from "#/ownership.ts";
import type { TurnIntent } from "#/turn/controls.ts";
import { draftedBy, phaseOf, teamOfRole } from "#/turn/flow.ts";
import type { Allowance, TurnPlan } from "#/turn/plan.ts";
import type { TurnState } from "#/turn/state.ts";

export type Guide<I> = {
  readonly steps: readonly FlowStep[];
  readonly current: number;
  readonly actions: readonly ViewNode<I>[];
};

export type Tail<I> = {
  readonly step: FlowStep;
  readonly reached: boolean;
  readonly actions: readonly ViewNode<I>[];
};

export type TurnFlowInput<I> = {
  readonly plan: TurnPlan;
  readonly turn: TurnState;
  readonly teams: TeamsQuery;
  readonly wrap: (intent: TurnIntent) => I;
};

type StageState = "done" | "current" | "upcoming";

const WINNER_STEP_COUNT = 1;

const STEPS_PER_STAGE = 2;

const placeStepIndexOf = (stage: number): number => WINNER_STEP_COUNT + stage * STEPS_PER_STAGE;

const confirmStepIndexOf = (stage: number): number => placeStepIndexOf(stage) + 1;

const quotaOf = (
  { turn, teams }: Pick<TurnFlowInput<unknown>, "turn" | "teams">,
  allowance: Allowance,
  stageState: StageState,
): StepQuota => {
  const team = teamOfRole(turn, teams, allowance.role);
  const left = {
    done: 0,
    upcoming: allowance.limit,
    current: Math.max(0, allowance.limit - draftedBy(turn, team).length),
  }[stageState];
  return { tint: teamColorRef(teams, team), total: allowance.limit, left };
};

const stageStateOf = (
  { plan, turn }: Pick<TurnFlowInput<unknown>, "plan" | "turn">,
  stage: number,
): StageState => {
  if (phaseOf(plan, turn).kind === "awaiting-winner") return "upcoming";
  if (stage < turn.stage) return "done";
  return stage === turn.stage ? "current" : "upcoming";
};

const isUsedUp = (quotas: readonly StepQuota[]): boolean => quotas.every(({ left }) => left === 0);

const isCurrentStageUsedUp = (input: TurnFlowInput<unknown>): boolean => {
  const phase = phaseOf(input.plan, input.turn);
  return (
    phase.kind === "placing" &&
    isUsedUp(phase.stage.map((allowance) => quotaOf(input, allowance, "current")))
  );
};

const winnerActions = <I>({ teams, wrap }: TurnFlowInput<I>): ViewNode<I>[] =>
  teamNumbersOf(teams).map((team): ViewNode<I> => ({
    kind: "button",
    icon: "crown",
    label: ruleKitMessages.declareWinner(team),
    intent: wrap({ kind: "declare-winner", team }),
    tint: teamColorRef(teams, team),
    prominence: "default",
  }));

const confirmAction = <I>({ wrap }: TurnFlowInput<I>, usedUp: boolean): ViewNode<I> => ({
  kind: "button",
  icon: "check",
  label: ruleKitMessages.confirmDraft,
  intent: wrap({ kind: "confirm-draft" }),
  prominence: usedUp ? "default" : "quiet",
  hotkey: "enter",
});

const actionsOf = <I>(input: TurnFlowInput<I>): ViewNode<I>[] =>
  phaseOf(input.plan, input.turn).kind === "awaiting-winner"
    ? winnerActions(input)
    : [confirmAction(input, isCurrentStageUsedUp(input))];

const winnerStep = (): FlowStep => ({
  icon: "dot",
  label: ruleKitMessages.declareWinnerStep,
  quotas: [],
});

const placeStepLabel = (input: TurnFlowInput<unknown>, stage: readonly Allowance[]): string =>
  ruleKitMessages.placeStep(
    stage.map(({ role, limit }) => {
      const team = teamOfRole(input.turn, input.teams, role);
      return {
        subject:
          team === NO_TEAM ? ruleKitMessages.roleSubject(role) : ruleKitMessages.teamSubject(team),
        limit,
      };
    }),
  );

const placeStep = (input: TurnFlowInput<unknown>, stage: number): FlowStep => {
  const allowances = input.plan[stage] ?? [];
  const state = stageStateOf(input, stage);
  const quotas = allowances.map((allowance) => quotaOf(input, allowance, state));
  return {
    icon: "square-plus",
    label: placeStepLabel(input, allowances),
    tint: quotas.length === 1 ? quotas[0]?.tint : undefined,
    quotas,
  };
};

const confirmStep = (): FlowStep => ({
  icon: "dot",
  label: ruleKitMessages.confirmStep,
  quotas: [],
});

const currentIndexOf = (input: TurnFlowInput<unknown>): number => {
  if (phaseOf(input.plan, input.turn).kind === "awaiting-winner") return 0;
  return isCurrentStageUsedUp(input)
    ? confirmStepIndexOf(input.turn.stage)
    : placeStepIndexOf(input.turn.stage);
};

export const turnFlow = <I>(input: TurnFlowInput<I>): Guide<I> => ({
  steps: [
    winnerStep(),
    ...input.plan.flatMap((_, stage) => [placeStep(input, stage), confirmStep()]),
  ],
  current: currentIndexOf(input),
  actions: actionsOf(input),
});

const spent = (step: FlowStep): FlowStep => ({
  ...step,
  quotas: step.quotas.map((quota) => ({ ...quota, left: 0 })),
});

export const composeGuide = <I>(flow: Guide<I>, tail: readonly Tail<I>[]): Guide<I> => {
  const reachedAt = tail.findIndex(({ reached }) => reached);
  const turnSteps = reachedAt === -1 ? flow.steps : flow.steps.map(spent);
  return {
    steps: [...turnSteps, ...tail.map(({ step }) => step)],
    current: reachedAt === -1 ? flow.current : flow.steps.length + reachedAt,
    actions: reachedAt === -1 ? flow.actions : (tail[reachedAt]?.actions ?? []),
  };
};

export const guideNode = <I>(guide: Guide<I>): ViewNode<I> => ({
  kind: "steps",
  label: ruleKitMessages.guide,
  ...guide,
});

export const finishedTail = <I>({
  label,
  tint,
  reached,
  newGame,
}: {
  readonly label: string;
  readonly tint?: ColorRef;
  readonly reached: boolean;
  readonly newGame: I;
}): Tail<I> => ({
  step: { icon: "flag", label, tint, quotas: [] },
  reached,
  actions: [
    {
      kind: "button",
      icon: "play",
      label: ruleKitMessages.newGame,
      intent: newGame,
      prominence: "default",
    },
  ],
});

export const clearPaintCommands = (paint: KeyedRows): TileColorCommand[] =>
  paint.flatMap((row, boardIndex) => {
    const keys = row.flatMap((value, key) => (value === 0 ? [] : [key]));
    return keys.length === 0 ? [] : [paintCommand(boardIndex, keys, 0)];
  });
