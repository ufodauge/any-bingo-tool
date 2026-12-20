import { ownerOf, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import type { PatternMatch } from "@any-bingo/rule-kit/board/patterns.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import { effectOfShape, type EffectId, type EffectSetup } from "#/effects.ts";
import { placeObstacles, startSameIcon, takeRandomCells } from "#/effectsApply.ts";
import { keyAt } from "#/grid.ts";
import { recordMilestones } from "#/milestones.ts";
import {
  cellsOf,
  opponentBoardOf,
  teamsOf,
  withColors,
  withInvincible,
  withNextBatchIn,
  withObstacles,
  withSameIconAgedIn,
  type Position,
  type Rules,
} from "#/position.ts";
import { pointsOfShape } from "#/scoring.ts";
import { centerOfMatch, findShapes, type ShapeId } from "#/shapes.ts";
import {
  isFinished,
  keysOnBoard,
  scoreOf,
  withScore,
  withSettlements,
  type Effects,
} from "#/state.ts";

type TeamStep =
  | { readonly kind: "settled"; readonly position: Position }
  | { readonly kind: "awaiting-pick"; readonly position: Position; readonly effects: Effects };

type Counted = { readonly position: Position; readonly effects: Effects };

const ITERATIONS_MAX = 64;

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
