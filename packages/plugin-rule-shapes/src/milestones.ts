import type { TeamNumber } from "@any-bingo/contract/ports/teams.ts";

import { scoreOf, type ShapesState } from "#/state.ts";

export const WIN_SCORE = 15;

export const RESET_SCORE = Math.ceil(WIN_SCORE / 2);

/**
 * @example lowestScoringTeams({ ...emptyShapesState(), scores: [20, 14] }, [1, 2]) // => [2]
 * @example lowestScoringTeams({ ...emptyShapesState(), scores: [16, 16] }, [1, 2]) // => [1, 2]
 */
export const lowestScoringTeams = (
  state: ShapesState,
  teams: readonly TeamNumber[],
): TeamNumber[] => {
  const lowest = Math.min(...teams.map((team) => scoreOf(state, team)));
  return teams.filter((team) => scoreOf(state, team) === lowest);
};

export const grantResetRights = (
  state: ShapesState,
  holder: TeamNumber,
  teams: readonly TeamNumber[],
): ShapesState => ({
  ...state,
  reset: { status: "granted", holder, rights: teams.map(() => 1) },
});

const reachesResetScore = (state: ShapesState, teams: readonly TeamNumber[]): boolean =>
  teams.some((team) => scoreOf(state, team) >= RESET_SCORE);

const settledResetOf = (state: ShapesState, teams: readonly TeamNumber[]): ShapesState => {
  if (state.reset.status !== "dormant" || !reachesResetScore(state, teams)) return state;
  const [only, ...others] = lowestScoringTeams(state, teams);
  if (only === undefined || others.length > 0) {
    return { ...state, reset: { ...state.reset, status: "awaiting-gm" } };
  }
  return grantResetRights(state, only, teams);
};

export const recordMilestones = (
  state: ShapesState,
  teams: readonly TeamNumber[],
  settled: TeamNumber,
): ShapesState => {
  const settledReset = settledResetOf(state, teams);
  const wins = settledReset.champion === 0 && scoreOf(settledReset, settled) >= WIN_SCORE;
  return wins ? { ...settledReset, champion: settled } : settledReset;
};
