import {
  ownerOf,
  representativeColorOf,
  type TeamNumber,
  type TeamsQuery,
} from "@any-bingo/contract/ports/teams.ts";
import { shuffleArrayWith, type SplitMix64 } from "@any-bingo/contract/util/random.ts";
import type { PatternMatch } from "@any-bingo/rule-kit/board/patterns.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import { keyAt } from "#/grid.ts";
import { recordMilestones } from "#/milestones.ts";
import { pointsOfShape } from "#/scoring.ts";
import { centerOfMatch, findShapes, PLUS_TAKES, type ShapeCells, type ShapeId } from "#/shapes.ts";
import {
  isFinished,
  keysOnBoard,
  scoreOf,
  withKeysOnBoard,
  withNextBatch,
  withScore,
  withSettlements,
  type Effects,
  type ShapesState,
} from "#/state.ts";

export type Rules = {
  readonly side: number;
  readonly teams: TeamsQuery;
  random(...salt: readonly number[]): SplitMix64;
};

export type Position = {
  readonly state: ShapesState;
  readonly colors: readonly (readonly number[])[];
};

type TeamStep =
  | { readonly kind: "settled"; readonly position: Position }
  | { readonly kind: "awaiting-pick"; readonly position: Position; readonly effects: Effects };

type Counted = { readonly position: Position; readonly effects: Effects };

const ITERATIONS_MAX = 64;

const teamsOf = ({ teamCount }: TeamsQuery): TeamNumber[] =>
  Array.from({ length: teamCount }, (_, i) => i + 1);

const opponentBoardOf = (teams: TeamsQuery, team: TeamNumber): number =>
  boardOfTeam(teamsOf(teams).find((other) => other !== team) ?? team);

const cellsOf = ({ side }: Rules, { state, colors }: Position, boardIndex: number): ShapeCells => ({
  side,
  colors: colors[boardIndex] ?? [],
  obstacles: new Set(keysOnBoard(state.obstacles, boardIndex)),
  invincible: new Set(keysOnBoard(state.invincible, boardIndex)),
});

const withColors = (
  position: Position,
  boardIndex: number,
  update: (colors: readonly number[]) => number[],
): Position => ({
  ...position,
  colors: position.colors.map((colors, i) => (i === boardIndex ? update(colors) : colors)),
});

const withObstacles = (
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

const withInvincible = (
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

const matchesOfShape = (matches: readonly PatternMatch<ShapeId>[], id: ShapeId) =>
  matches.filter((match) => match.id === id);

const effectsOf = (side: number, matches: readonly PatternMatch<ShapeId>[]): Effects => ({
  picksLeft: matchesOfShape(matches, "cube").length,
  clearsObstacles: matchesOfShape(matches, "line").length > 0,
  diamondCenters: matchesOfShape(matches, "diamond").map((match) =>
    keyAt(side, centerOfMatch(match)),
  ),
  pluses: matchesOfShape(matches, "plus").length,
});

const countShapes = (rules: Rules, position: Position, team: TeamNumber): Counted | undefined => {
  const boardIndex = boardOfTeam(team);
  const { side } = rules;
  const matches = findShapes(
    cellsOf(rules, position, boardIndex),
    (color) => ownerOf(rules.teams, color) === team,
  );
  if (matches.length === 0) return undefined;
  const holdCenters = matchesOfShape(matches, "hold").map((match) =>
    keyAt(side, centerOfMatch(match)),
  );
  const spared = new Set([...keysOnBoard(position.state.invincible, boardIndex), ...holdCenters]);
  const used = matches.flatMap(({ filled }) => filled.map((point) => keyAt(side, point)));
  const points = matches.reduce(
    (sum, { id }) => sum + pointsOfShape(position.state.scoring, id),
    0,
  );
  const consumed = new Set(used.filter((key) => !spared.has(key)));
  const settlements = matches.map(({ id, filled }) => ({
    team,
    shape: id,
    points: pointsOfShape(position.state.scoring, id),
    consumed: filled.map((point) => keyAt(side, point)).filter((key) => !spared.has(key)),
  }));
  const scored = {
    ...position,
    state: withSettlements(
      withScore(position.state, team, scoreOf(position.state, team) + points),
      settlements,
    ),
  };
  return {
    position: withInvincible(
      withColors(scored, boardIndex, (colors) =>
        colors.map((color, key) => (consumed.has(key) ? 0 : color)),
      ),
      boardIndex,
      holdCenters,
    ),
    effects: effectsOf(side, matches),
  };
};

const placeObstacles = (
  position: Position,
  boardIndex: number,
  centers: readonly number[],
): Position => {
  const placeable = centers.filter((key) => position.colors[boardIndex]?.[key] === 0);
  return withObstacles(position, boardIndex, [
    ...keysOnBoard(position.state.obstacles, boardIndex),
    ...placeable,
  ]);
};

const takeRandomCells = (
  rules: Rules,
  position: Position,
  team: TeamNumber,
  pluses: number,
): Position => {
  const boardIndex = boardOfTeam(team);
  const color = representativeColorOf(rules.teams, team);
  const obstacles = new Set(keysOnBoard(position.state.obstacles, boardIndex));
  const empties = (position.colors[boardIndex] ?? []).flatMap((value, key) =>
    value === 0 && !obstacles.has(key) ? [key] : [],
  );
  if (pluses === 0 || color === 0) return position;
  const rng = rules.random(
    position.state.turn.completedRounds,
    team,
    scoreOf(position.state, team),
    empties.length,
  );
  const taken = new Set(shuffleArrayWith(empties, rng).slice(0, pluses * PLUS_TAKES));
  return withColors(position, boardIndex, (colors) =>
    colors.map((value, key) => (taken.has(key) ? color : value)),
  );
};

const applyEffects = (
  rules: Rules,
  position: Position,
  team: TeamNumber,
  effects: Effects,
): TeamStep | { readonly kind: "applied"; readonly position: Position } => {
  const own = boardOfTeam(team);
  if (effects.picksLeft > 0 && keysOnBoard(position.state.obstacles, own).length > 0) {
    return { kind: "awaiting-pick", position, effects };
  }
  const cleared = effects.clearsObstacles ? withObstacles(position, own, []) : position;
  const marked = placeObstacles(
    cleared,
    opponentBoardOf(rules.teams, team),
    effects.diamondCenters,
  );
  return { kind: "applied", position: takeRandomCells(rules, marked, team, effects.pluses) };
};

const settleTeam = (
  rules: Rules,
  position: Position,
  team: TeamNumber,
  carried: Effects | undefined,
  iteration = 0,
): TeamStep => {
  if (iteration >= ITERATIONS_MAX) return { kind: "settled", position };
  const counted =
    carried === undefined ? countShapes(rules, position, team) : { position, effects: carried };
  if (counted === undefined) return { kind: "settled", position };
  const applied = applyEffects(rules, counted.position, team, counted.effects);
  return applied.kind === "applied"
    ? settleTeam(rules, applied.position, team, undefined, iteration + 1)
    : applied;
};

const settleQueue = (
  rules: Rules,
  position: Position,
  queue: readonly TeamNumber[],
  carried?: Effects,
): Position => {
  const [team, ...waiting] = queue;
  if (team === undefined || isFinished(position.state)) return position;
  const step = settleTeam(rules, position, team, carried);
  if (step.kind === "awaiting-pick") {
    return {
      ...step.position,
      state: { ...step.position.state, pending: { team, effects: step.effects, waiting } },
    };
  }
  const recorded = {
    ...step.position,
    state: recordMilestones(step.position.state, teamsOf(rules.teams), team),
  };
  return settleQueue(rules, recorded, waiting);
};

const withNextBatchIn = (position: Position): Position => ({
  ...position,
  state: withNextBatch(position.state),
});

export const settleRound = (
  rules: Rules,
  position: Position,
  order: readonly TeamNumber[],
): Position => settleQueue(rules, withNextBatchIn(position), order);

export const resumeAfterPick = (rules: Rules, position: Position, picked: number): Position => {
  const { pending } = position.state;
  if (pending === undefined) return position;
  const own = boardOfTeam(pending.team);
  const obstacles = keysOnBoard(position.state.obstacles, own);
  if (!obstacles.includes(picked)) return position;
  const batched = withNextBatchIn(position);
  const resumed = withObstacles(
    { ...batched, state: { ...batched.state, pending: undefined } },
    own,
    obstacles.filter((key) => key !== picked),
  );
  return settleQueue(rules, resumed, [pending.team, ...pending.waiting], {
    ...pending.effects,
    picksLeft: pending.effects.picksLeft - 1,
  });
};
