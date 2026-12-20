import {
  ownerOf,
  representativeColorOf,
  type TeamNumber,
  type TeamsQuery,
} from "@any-bingo/contract/ports/teams.ts";
import { shuffleArrayWith, type SplitMix64 } from "@any-bingo/contract/util/random.ts";
import type { PatternMatch } from "@any-bingo/rule-kit/board/patterns.ts";
import { pickIconCells } from "@any-bingo/rule-kit/iconCells.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import { effectOfShape, type EffectId, type EffectSetup } from "#/effects.ts";
import { keyAt } from "#/grid.ts";
import { recordMilestones } from "#/milestones.ts";
import { withSameIconsAged, withSameIconStarted } from "#/sameIcon.ts";
import { pointsOfShape } from "#/scoring.ts";
import {
  centerOfMatch,
  findShapes,
  RANDOM_TAKE_CELLS,
  type ShapeCells,
  type ShapeId,
} from "#/shapes.ts";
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
  readonly iconCount: number;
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

const SAME_ICON_SALT = 0x51c0;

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

const matchesWithEffect = (
  setup: EffectSetup,
  matches: readonly PatternMatch<ShapeId>[],
  effect: EffectId,
): PatternMatch<ShapeId>[] => matches.filter(({ id }) => effectOfShape(setup, id) === effect);

const centerKeysOf = (side: number, matches: readonly PatternMatch<ShapeId>[]): number[] =>
  matches.flatMap((match) => {
    const center = centerOfMatch(match);
    return center === undefined ? [] : [keyAt(side, center)];
  });

const effectsOf = (
  setup: EffectSetup,
  side: number,
  matches: readonly PatternMatch<ShapeId>[],
): Effects => {
  const withEffect = (effect: EffectId) => matchesWithEffect(setup, matches, effect);
  return {
    picksLeft: withEffect("pick-obstacle").length,
    clearsObstacles: withEffect("clear-obstacles").length > 0,
    obstacleCenters: centerKeysOf(side, withEffect("place-obstacle")),
    randomTakes: withEffect("take-random").length,
    sameIcon: withEffect("same-icon").length > 0,
  };
};

const countShapes = (rules: Rules, position: Position, team: TeamNumber): Counted | undefined => {
  const boardIndex = boardOfTeam(team);
  const { side } = rules;
  const matches = findShapes(
    cellsOf(rules, position, boardIndex),
    (color) => ownerOf(rules.teams, color) === team,
  );
  if (matches.length === 0) return undefined;
  const { effectSetup } = position.state;
  const invincibleCenters = centerKeysOf(
    side,
    matchesWithEffect(effectSetup, matches, "invincible"),
  );
  const spared = new Set([
    ...keysOnBoard(position.state.invincible, boardIndex),
    ...invincibleCenters,
  ]);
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
      invincibleCenters,
    ),
    effects: effectsOf(effectSetup, side, matches),
  };
};

const placeObstacles = (
  position: Position,
  boardIndex: number,
  centers: readonly number[],
): Position => {
  const invincible = new Set(keysOnBoard(position.state.invincible, boardIndex));
  const existing = keysOnBoard(position.state.obstacles, boardIndex);
  const placed = new Set(centers.filter((key) => !invincible.has(key) && !existing.includes(key)));
  const crushed = withColors(position, boardIndex, (colors) =>
    colors.map((color, key) => (placed.has(key) ? 0 : color)),
  );
  return withObstacles(crushed, boardIndex, [...existing, ...placed]);
};

const takeRandomCells = (
  rules: Rules,
  position: Position,
  team: TeamNumber,
  randomTakes: number,
): Position => {
  const boardIndex = boardOfTeam(team);
  const color = representativeColorOf(rules.teams, team);
  const obstacles = new Set(keysOnBoard(position.state.obstacles, boardIndex));
  const empties = (position.colors[boardIndex] ?? []).flatMap((value, key) =>
    value === 0 && !obstacles.has(key) ? [key] : [],
  );
  if (randomTakes === 0 || color === 0) return position;
  const rng = rules.random(
    position.state.turn.completedRounds,
    team,
    scoreOf(position.state, team),
    empties.length,
  );
  const taken = new Set(shuffleArrayWith(empties, rng).slice(0, randomTakes * RANDOM_TAKE_CELLS));
  return withColors(position, boardIndex, (colors) =>
    colors.map((value, key) => (taken.has(key) ? color : value)),
  );
};

const startSameIcon = (rules: Rules, position: Position, team: TeamNumber): Position => {
  if (rules.iconCount === 0) return position;
  const rng = rules.random(
    SAME_ICON_SALT,
    position.state.turn.completedRounds,
    team,
    scoreOf(position.state, team),
    rules.iconCount,
  );
  const picked = pickIconCells({
    iconCount: rules.iconCount,
    keys: Array.from({ length: rules.side * rules.side }, (_, key) => key),
    count: position.state.effectSetup.sameIconCells,
    random: rng,
  });
  return picked === undefined
    ? position
    : {
        ...position,
        state: withSameIconStarted(position.state, opponentBoardOf(rules.teams, team), picked),
      };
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
    effects.obstacleCenters,
  );
  const taken = takeRandomCells(rules, marked, team, effects.randomTakes);
  return {
    kind: "applied",
    position: effects.sameIcon ? startSameIcon(rules, taken, team) : taken,
  };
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

const withSameIconAgedIn = (position: Position): Position => ({
  ...position,
  state: { ...position.state, sameIcons: withSameIconsAged(position.state.sameIcons) },
});

export const settleRound = (
  rules: Rules,
  position: Position,
  order: readonly TeamNumber[],
): Position => settleQueue(rules, withSameIconAgedIn(withNextBatchIn(position)), order);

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
