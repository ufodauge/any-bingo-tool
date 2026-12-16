import {
  NO_TEAM,
  teamNumbersOf,
  type TeamNumber,
  type TeamsQuery,
} from "@any-bingo/contract/ports/teams.ts";

import type { Stage, TurnPlan, TurnRole } from "#/turn/plan.ts";
import { NO_WINNER, type DraftEntry, type TurnState } from "#/turn/state.ts";

export type TurnPhase =
  | { readonly kind: "awaiting-winner" }
  | { readonly kind: "placing"; readonly stage: Stage };

export type Confirmation = {
  readonly turn: TurnState;
  readonly confirmed: readonly DraftEntry[];
};

export const phaseOf = (plan: TurnPlan, turn: TurnState): TurnPhase => {
  const stage = plan[turn.stage];
  return turn.winner === NO_WINNER || stage === undefined
    ? { kind: "awaiting-winner" }
    : { kind: "placing", stage };
};

export const isFirstRound = (turn: TurnState): boolean => turn.completedRounds === 0;

export const teamOfRole = (turn: TurnState, teams: TeamsQuery, role: TurnRole): TeamNumber => {
  if (turn.winner === NO_WINNER) return NO_TEAM;
  if (role === "winner") return turn.winner;
  return teamNumbersOf(teams).find((team) => team !== turn.winner) ?? NO_TEAM;
};

export const placementLimitOf = (
  plan: TurnPlan,
  turn: TurnState,
  teams: TeamsQuery,
  team: TeamNumber,
): number => {
  const phase = phaseOf(plan, turn);
  if (phase.kind === "awaiting-winner") return 0;
  return phase.stage
    .filter(({ role }) => teamOfRole(turn, teams, role) === team)
    .reduce((sum, { limit }) => sum + limit, 0);
};

export const draftedBy = (turn: TurnState, team: TeamNumber): DraftEntry[] =>
  turn.draft.filter((entry) => entry.team === team);

export const placementsLeftOf = (
  plan: TurnPlan,
  turn: TurnState,
  teams: TeamsQuery,
  team: TeamNumber,
): number => Math.max(0, placementLimitOf(plan, turn, teams, team) - draftedBy(turn, team).length);

const sameEntry = (a: DraftEntry, b: DraftEntry): boolean =>
  a.team === b.team && a.boardIndex === b.boardIndex && a.key === b.key;

export const isDrafted = (turn: TurnState, entry: DraftEntry): boolean =>
  turn.draft.some((drafted) => sameEntry(drafted, entry));

export const isDraftedAt = (turn: TurnState, boardIndex: number, key: number): boolean =>
  turn.draft.some((drafted) => drafted.boardIndex === boardIndex && drafted.key === key);

export const draftedAt = (
  turn: TurnState,
  boardIndex: number,
  key: number,
): DraftEntry | undefined =>
  turn.draft.find((drafted) => drafted.boardIndex === boardIndex && drafted.key === key);

export const canDraft = (
  plan: TurnPlan,
  turn: TurnState,
  teams: TeamsQuery,
  entry: DraftEntry,
): boolean =>
  placementsLeftOf(plan, turn, teams, entry.team) > 0 &&
  !isDraftedAt(turn, entry.boardIndex, entry.key);

export const declareWinner = (plan: TurnPlan, turn: TurnState, winner: TeamNumber): TurnState =>
  phaseOf(plan, turn).kind === "awaiting-winner" ? { ...turn, stage: 0, winner, draft: [] } : turn;

export const toggleDraft = (
  plan: TurnPlan,
  turn: TurnState,
  teams: TeamsQuery,
  entry: DraftEntry,
): TurnState => {
  if (isDrafted(turn, entry)) {
    return { ...turn, draft: turn.draft.filter((drafted) => !sameEntry(drafted, entry)) };
  }
  return canDraft(plan, turn, teams, entry) ? { ...turn, draft: [...turn.draft, entry] } : turn;
};

export const discardDraft = (turn: TurnState): TurnState => ({ ...turn, draft: [] });

export const confirmDraft = (plan: TurnPlan, turn: TurnState): Confirmation => {
  if (phaseOf(plan, turn).kind === "awaiting-winner") return { turn, confirmed: [] };
  const nextStage = turn.stage + 1;
  const roundEnds = nextStage >= plan.length;
  return {
    confirmed: turn.draft,
    turn: roundEnds
      ? { completedRounds: turn.completedRounds + 1, stage: 0, winner: NO_WINNER, draft: [] }
      : { ...turn, stage: nextStage, draft: [] },
  };
};
