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

export type Flow<I> = {
  readonly steps: readonly FlowStep<I>[];
  readonly current: number;
};

export type Tail<I> = { readonly step: FlowStep<I>; readonly reached: boolean };

export type TurnFlowInput<I> = {
  readonly plan: TurnPlan;
  readonly turn: TurnState;
  readonly teams: TeamsQuery;
  readonly wrap: (intent: TurnIntent) => I;
};

const WINNER_STEP_COUNT = 1;

const STEPS_PER_STAGE = 2;

const placeStepIndexOf = (stage: number): number => WINNER_STEP_COUNT + stage * STEPS_PER_STAGE;

const confirmStepIndexOf = (stage: number): number => placeStepIndexOf(stage) + 1;

const quotaOf = (
  { turn, teams }: Pick<TurnFlowInput<unknown>, "turn" | "teams">,
  allowance: Allowance,
  stageState: "done" | "current" | "upcoming",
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
): "done" | "current" | "upcoming" => {
  if (phaseOf(plan, turn).kind === "awaiting-winner") return "upcoming";
  if (stage < turn.stage) return "done";
  return stage === turn.stage ? "current" : "upcoming";
};

const isUsedUp = (quotas: readonly StepQuota[]): boolean => quotas.every(({ left }) => left === 0);

const draftActions = <I>(
  { turn, wrap }: Pick<TurnFlowInput<I>, "turn" | "wrap">,
  confirmProminence: "quiet" | "default",
): ViewNode<I>[] => [
  {
    kind: "button",
    icon: "eraser",
    label: ruleKitMessages.discardDraft,
    intent: wrap({ kind: "discard-draft" }),
    disabled: turn.draft.length === 0,
    prominence: "quiet",
  },
  {
    kind: "button",
    icon: "check",
    label: ruleKitMessages.confirmDraft,
    intent: wrap({ kind: "confirm-draft" }),
    prominence: confirmProminence,
    hotkey: "enter",
  },
];

const winnerStep = <I>({ teams, wrap }: TurnFlowInput<I>): FlowStep<I> => ({
  icon: "crown",
  label: ruleKitMessages.declareWinnerStep,
  quotas: [],
  actions: teamNumbersOf(teams).map((team): ViewNode<I> => ({
    kind: "button",
    icon: "crown",
    label: ruleKitMessages.declareWinner(team),
    intent: wrap({ kind: "declare-winner", team }),
    tint: teamColorRef(teams, team),
    prominence: "default",
  })),
});

const placeStepLabel = (input: TurnFlowInput<unknown>, stage: readonly Allowance[]): string => {
  const teams = stage.map(({ role }) => teamOfRole(input.turn, input.teams, role));
  return teams.every((team) => team !== NO_TEAM)
    ? ruleKitMessages.placeStep(teams)
    : ruleKitMessages.placeStepOfRoles(stage.map(({ role }) => role));
};

const placeStep = <I>(input: TurnFlowInput<I>, stage: number): FlowStep<I> => {
  const allowances = input.plan[stage] ?? [];
  const state = stageStateOf(input, stage);
  const quotas = allowances.map((allowance) => quotaOf(input, allowance, state));
  return {
    icon: "square-plus",
    label: placeStepLabel(input, allowances),
    tint: quotas.length === 1 ? quotas[0]?.tint : undefined,
    quotas,
    actions: draftActions(input, "quiet"),
  };
};

const confirmStep = <I>(input: TurnFlowInput<I>): FlowStep<I> => ({
  icon: "check",
  label: ruleKitMessages.confirmDraft,
  quotas: [],
  actions: draftActions(input, "default"),
});

const currentIndexOf = (input: TurnFlowInput<unknown>): number => {
  const phase = phaseOf(input.plan, input.turn);
  if (phase.kind === "awaiting-winner") return 0;
  const quotas = phase.stage.map((allowance) => quotaOf(input, allowance, "current"));
  return isUsedUp(quotas)
    ? confirmStepIndexOf(input.turn.stage)
    : placeStepIndexOf(input.turn.stage);
};

export const turnFlow = <I>(input: TurnFlowInput<I>): Flow<I> => ({
  steps: [
    winnerStep(input),
    ...input.plan.flatMap((_, stage) => [placeStep(input, stage), confirmStep(input)]),
  ],
  current: currentIndexOf(input),
});

const spent = <I>(step: FlowStep<I>): FlowStep<I> => ({
  ...step,
  quotas: step.quotas.map((quota) => ({ ...quota, left: 0 })),
});

export const guideNode = <I>(flow: Flow<I>, tail: readonly Tail<I>[]): ViewNode<I> => {
  const reachedAt = tail.findIndex(({ reached }) => reached);
  const turnSteps = reachedAt === -1 ? flow.steps : flow.steps.map(spent);
  return {
    kind: "steps",
    label: ruleKitMessages.guide,
    current: reachedAt === -1 ? flow.current : flow.steps.length + reachedAt,
    steps: [...turnSteps, ...tail.map(({ step }) => step)],
  };
};

export const finishedStep = <I>({
  label,
  tint,
  newGame,
}: {
  readonly label: string;
  readonly tint?: ColorRef;
  readonly newGame: I;
}): FlowStep<I> => ({
  icon: "flag",
  label,
  tint,
  quotas: [],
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
