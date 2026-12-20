import type { TeamNumber, TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import { withSameIconsAged } from "#/sameIcon.ts";
import type { ShapeCells } from "#/shapes.ts";
import { keysOnBoard, withKeysOnBoard, withNextBatch, type ShapesState } from "#/state.ts";

export type Rules = {
  readonly side: number;
  readonly iconCount: number;
  readonly teams: TeamsQuery;
  random(...salt: readonly number[]): SplitMix64;
};

export type Position = {
  readonly state: ShapesState;
  readonly colors: readonly (readonly number[])[];
};

export const teamsOf = ({ teamCount }: TeamsQuery): TeamNumber[] =>
  Array.from({ length: teamCount }, (_, i) => i + 1);

export const opponentBoardOf = (teams: TeamsQuery, team: TeamNumber): number =>
  boardOfTeam(teamsOf(teams).find((other) => other !== team) ?? team);

export const cellsOf = (
  { side }: Rules,
  { state, colors }: Position,
  boardIndex: number,
): ShapeCells => ({
  side,
  colors: colors[boardIndex] ?? [],
  obstacles: new Set(keysOnBoard(state.obstacles, boardIndex)),
  invincible: new Set(keysOnBoard(state.invincible, boardIndex)),
});

export const withColors = (
  position: Position,
  boardIndex: number,
  update: (colors: readonly number[]) => number[],
): Position => ({
  ...position,
  colors: position.colors.map((colors, i) => (i === boardIndex ? update(colors) : colors)),
});

export const withObstacles = (
  position: Position,
  boardIndex: number,
  keys: readonly number[],
): Position => ({
  ...position,
  state: {
    ...position.state,
    obstacles: withKeysOnBoard(position.state.obstacles, boardIndex, keys),
  },
});

export const withInvincible = (
  position: Position,
  boardIndex: number,
  keys: readonly number[],
): Position => ({
  ...position,
  state: {
    ...position.state,
    invincible: withKeysOnBoard(position.state.invincible, boardIndex, [
      ...keysOnBoard(position.state.invincible, boardIndex),
      ...keys,
    ]),
  },
});

export const withNextBatchIn = (position: Position): Position => ({
  ...position,
  state: withNextBatch(position.state),
});

export const withSameIconAgedIn = (position: Position): Position => ({
  ...position,
  state: { ...position.state, sameIcons: withSameIconsAged(position.state.sameIcons) },
});
