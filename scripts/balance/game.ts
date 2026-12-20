import type { TeamNumber, TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { ownerOf, representativeColorOf } from "@any-bingo/contract/ports/teams.ts";
import { shuffleArrayWith, SplitMix64 } from "@any-bingo/contract/util/random.ts";
import type { EffectSetup } from "@any-bingo/plugin-rule-shapes/effects.ts";
import { keyAt } from "@any-bingo/plugin-rule-shapes/grid.ts";
import type { Position, Rules } from "@any-bingo/plugin-rule-shapes/position.ts";
import type { Scoring } from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { resumeAfterPick, settleRound } from "@any-bingo/plugin-rule-shapes/settle.ts";
import {
  centerOfMatch,
  findShapes,
  SHAPE_IDS,
  type ShapeId,
} from "@any-bingo/plugin-rule-shapes/shapes.ts";
import {
  emptyShapesState,
  freshSettlementsOf,
  keysOnBoard,
  scoreOf,
  withKeysOnBoard,
  type Settlement,
} from "@any-bingo/plugin-rule-shapes/state.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import { placementsOf, type BoardView, type Placement } from "#/placements.ts";
import { chooseCells, chooseObstacle, type Policy } from "#/policies.ts";
import { chance, mixSeed, streamOf } from "#/random.ts";
import { sumOf } from "#/stats.ts";

export const TEAMS: TeamsQuery = { teamCount: 2, colorOwners: [1, 2, 0] };

const TEAM_NUMBERS: readonly TeamNumber[] = [1, 2];

const WINNER_PLACEMENTS = 2;

const LOSER_PLACEMENTS = 1;

export type GameSetup = {
  readonly side: number;
  readonly cap: number;
  readonly firstTeamOuterWinRate: number;
  readonly firstTeamInvincibleStart: number;
  readonly firstTeamObstacleStart: number;
  readonly obstacleStartNearCenter: boolean;
  readonly tripleJam: boolean;
  readonly scoring: Scoring;
  readonly effectSetup: EffectSetup;
  readonly policies: readonly [Policy, Policy];
  readonly seed: number;
};

export type RoundRecord = {
  readonly round: number;
  readonly outerWinner: TeamNumber;
  readonly position: Position;
  readonly settlements: readonly Settlement[];
  readonly obstaclesPlaced: readonly [number, number];
};

const opponentOf = (team: TeamNumber): TeamNumber => (team === 1 ? 2 : 1);

const emptyPosition = (
  scoring: Scoring,
  effectSetup: EffectSetup,
  side: number,
  invincibleStart: readonly number[],
  obstacleStart: readonly number[],
): Position => ({
  state: {
    ...emptyShapesState(),
    scoring,
    effectSetup,
    invincible: [[...invincibleStart], []],
    obstacles: withKeysOnBoard(emptyShapesState().obstacles, 0, obstacleStart),
  },
  colors: TEAM_NUMBERS.map((team) =>
    Array.from({ length: side * side }, (_, key) =>
      team === 1 && invincibleStart.includes(key) ? representativeColorOf(TEAMS, team) : 0,
    ),
  ),
});

const boardViewOf = (position: Position, team: TeamNumber): BoardView => {
  const boardIndex = boardOfTeam(team);
  const colors = position.colors[boardIndex] ?? [];
  const obstacles = keysOnBoard(position.state.obstacles, boardIndex);
  return {
    owned: colors.map((color) => ownerOf(TEAMS, color) === team),
    free: colors.map((color, key) => color === 0 && !obstacles.includes(key)),
    invincible: new Set(keysOnBoard(position.state.invincible, boardIndex)),
  };
};

const withPlaced = (position: Position, team: TeamNumber, keys: readonly number[]): Position => ({
  ...position,
  colors: position.colors.map((row, boardIndex) =>
    boardIndex === boardOfTeam(team)
      ? row.map((color, key) => (keys.includes(key) ? representativeColorOf(TEAMS, team) : color))
      : row,
  ),
});

const withRound = (position: Position, round: number): Position => ({
  ...position,
  state: { ...position.state, turn: { ...position.state.turn, completedRounds: round } },
});

const rulesOf = (side: number, seed: number): Rules => ({
  side,
  iconCount: 0,
  teams: TEAMS,
  random: (...salt) => new SplitMix64(mixSeed(seed, ...salt)),
});

type Settled = {
  readonly position: Position;
  readonly settlements: readonly Settlement[];
  readonly obstaclesPlaced: readonly [number, number];
};

const obstaclesOn = (position: Position, boardIndex: number): readonly number[] =>
  keysOnBoard(position.state.obstacles, boardIndex);

const newObstaclesBetween = (before: Position, after: Position): readonly [number, number] => {
  const countAdded = (boardIndex: number): number =>
    obstaclesOn(after, boardIndex).filter((key) => !obstaclesOn(before, boardIndex).includes(key))
      .length;
  return [countAdded(0), countAdded(1)];
};

const addCounts = (
  a: readonly [number, number],
  b: readonly [number, number],
): readonly [number, number] => [a[0] + b[0], a[1] + b[1]];

const NO_OBSTACLES: readonly [number, number] = [0, 0];

const tripleCentersOf = (rules: Rules, position: Position, team: TeamNumber): number[] => {
  const boardIndex = boardOfTeam(team);
  return findShapes(
    {
      side: rules.side,
      colors: position.colors[boardIndex] ?? [],
      obstacles: new Set(obstaclesOn(position, boardIndex)),
      invincible: new Set(keysOnBoard(position.state.invincible, boardIndex)),
    },
    (color) => ownerOf(TEAMS, color) === team,
  )
    .filter(({ id }) => id === "triple")
    .flatMap((match) => {
      const center = centerOfMatch(match);
      return center === undefined ? [] : [keyAt(rules.side, center)];
    });
};

const withObstaclesOnOpponent = (
  position: Position,
  team: TeamNumber,
  centers: readonly number[],
): Position => {
  const target = boardOfTeam(opponentOf(team));
  const placeable = centers.filter((key) => position.colors[target]?.[key] === 0);
  return {
    ...position,
    state: {
      ...position.state,
      obstacles: withKeysOnBoard(position.state.obstacles, target, [
        ...obstaclesOn(position, target),
        ...placeable,
      ]),
    },
  };
};

const settleTeamWithPicks = (
  rules: Rules,
  placements: readonly Placement[],
  policies: readonly [Policy, Policy],
  rng: SplitMix64,
  start: Position,
  team: TeamNumber,
): Settled => {
  const settledOnce = settleRound(rules, start, [team]);
  const resume = ({ position, settlements, obstaclesPlaced }: Settled): Settled => {
    const { pending } = position.state;
    if (pending === undefined) return { position, settlements, obstaclesPlaced };
    const policy = policies[boardOfTeam(pending.team)]!;
    const obstacles = obstaclesOn(position, boardOfTeam(pending.team));
    const picked = chooseObstacle(
      policy,
      placements,
      boardViewOf(position, pending.team),
      obstacles,
      rng,
    );
    const next = resumeAfterPick(rules, position, picked);
    return resume({
      position: next,
      settlements: [...settlements, ...freshSettlementsOf(next.state)],
      obstaclesPlaced: addCounts(obstaclesPlaced, newObstaclesBetween(position, next)),
    });
  };
  return resume({
    position: settledOnce,
    settlements: freshSettlementsOf(settledOnce.state),
    obstaclesPlaced: newObstaclesBetween(start, settledOnce),
  });
};

const settleInOrder = (
  rules: Rules,
  placements: readonly Placement[],
  setup: GameSetup,
  rng: SplitMix64,
  start: Position,
  order: readonly TeamNumber[],
): Settled =>
  order.reduce<Settled>(
    (settled, team) => {
      const centers = setup.tripleJam ? tripleCentersOf(rules, settled.position, team) : [];
      const step = settleTeamWithPicks(
        rules,
        placements,
        setup.policies,
        rng,
        settled.position,
        team,
      );
      const jammed = withObstaclesOnOpponent(step.position, team, centers);
      return {
        position: jammed,
        settlements: [...settled.settlements, ...step.settlements],
        obstaclesPlaced: addCounts(
          addCounts(settled.obstaclesPlaced, step.obstaclesPlaced),
          newObstaclesBetween(step.position, jammed),
        ),
      };
    },
    { position: start, settlements: [], obstaclesPlaced: NO_OBSTACLES },
  );

const shuffledKeys = (side: number, seed: number, stream: number): number[] =>
  shuffleArrayWith(
    Array.from({ length: side * side }, (_, key) => key),
    streamOf(seed, stream),
  );

/**
 * @example distanceFromCenter(7, 24) // => 0
 * @example distanceFromCenter(7, 0) // => 6
 */
export const distanceFromCenter = (side: number, key: number): number => {
  const middle = (side - 1) / 2;
  return Math.abs((key % side) - middle) + Math.abs(Math.floor(key / side) - middle);
};

const obstacleCandidates = (side: number, seed: number, nearCenter: boolean): number[] => {
  const shuffled = shuffledKeys(side, seed, 3);
  return nearCenter
    ? shuffled.toSorted((a, b) => distanceFromCenter(side, a) - distanceFromCenter(side, b))
    : shuffled;
};

export function* playRounds(setup: GameSetup): Generator<RoundRecord> {
  const { side, cap, firstTeamOuterWinRate, policies, seed } = setup;
  const rules = rulesOf(side, seed);
  const placements = placementsOf(side);
  const rng = streamOf(seed, 1);
  const invincibleStart = shuffledKeys(side, seed, 2).slice(0, setup.firstTeamInvincibleStart);
  const obstacleStart = obstacleCandidates(side, seed, setup.obstacleStartNearCenter)
    .filter((key) => !invincibleStart.includes(key))
    .slice(0, setup.firstTeamObstacleStart);
  let position = emptyPosition(
    setup.scoring,
    setup.effectSetup,
    side,
    invincibleStart,
    obstacleStart,
  );
  for (let round = 1; round <= cap; round++) {
    const outerWinner: TeamNumber = chance(rng, firstTeamOuterWinRate) ? 1 : 2;
    const order = [outerWinner, opponentOf(outerWinner)];
    const placed = order.reduce(
      (current, team, i) =>
        withPlaced(
          current,
          team,
          chooseCells(
            policies[boardOfTeam(team)]!,
            placements,
            boardViewOf(current, team),
            boardViewOf(current, opponentOf(team)),
            i === 0 ? WINNER_PLACEMENTS : LOSER_PLACEMENTS,
            rng,
          ),
        ),
      withRound(position, round),
    );
    const settled = settleInOrder(rules, placements, setup, rng, placed, order);
    position = settled.position;
    yield {
      round,
      outerWinner,
      position,
      settlements: settled.settlements,
      obstaclesPlaced: settled.obstaclesPlaced,
    };
    if (position.state.champion !== 0) return;
  }
}

export type FirstToReset = TeamNumber | "tie" | "none";

export type GameResult = {
  readonly policies: readonly [Policy, Policy];
  readonly winner: TeamNumber | undefined;
  readonly rounds: number;
  readonly pointsByShape: readonly Readonly<Record<ShapeId, number>>[];
  readonly countByShape: readonly Readonly<Record<ShapeId, number>>[];
  readonly obstaclesReceived: readonly [number, number];
  readonly firstToReset: FirstToReset;
  readonly snapshot: Snapshot | undefined;
};

export type Snapshot = {
  readonly invincibleDifference: number;
  readonly scoreDifference: number;
  readonly obstaclesReceivedDifference: number;
};

const firstToResetOf = (records: readonly RoundRecord[]): FirstToReset => {
  const reached = records.find(({ position }) => position.state.reset.status !== "dormant");
  if (reached === undefined) return "none";
  const { status, holder } = reached.position.state.reset;
  return status === "granted" ? opponentOf(holder as TeamNumber) : "tie";
};

const obstaclesReceivedIn = (records: readonly RoundRecord[]): readonly [number, number] =>
  records.reduce<readonly [number, number]>(
    (total, { obstaclesPlaced }) => addCounts(total, obstaclesPlaced),
    NO_OBSTACLES,
  );

const snapshotOf = (records: readonly RoundRecord[], round: number): Snapshot | undefined => {
  const record = records.find((candidate) => candidate.round === round);
  if (record === undefined) return undefined;
  const { position } = record;
  const [first, second] = obstaclesReceivedIn(records.filter((r) => r.round <= round));
  return {
    invincibleDifference:
      keysOnBoard(position.state.invincible, 0).length -
      keysOnBoard(position.state.invincible, 1).length,
    scoreDifference: scoreOf(position.state, 1) - scoreOf(position.state, 2),
    obstaclesReceivedDifference: first - second,
  };
};

const totalsByShape = (
  settlements: readonly Settlement[],
  team: TeamNumber,
  amountOf: (settlement: Settlement) => number,
): Record<ShapeId, number> =>
  Object.fromEntries(
    SHAPE_IDS.map((shape) => [
      shape,
      sumOf(
        settlements
          .filter((settlement) => settlement.team === team && settlement.shape === shape)
          .map(amountOf),
      ),
    ]),
  ) as Record<ShapeId, number>;

export const playGame = (setup: GameSetup, snapshotRound: number): GameResult => {
  const records = [...playRounds(setup)];
  const last = records.at(-1);
  const settlements = records.flatMap((record) => record.settlements);
  const champion = last?.position.state.champion ?? 0;
  return {
    policies: setup.policies,
    winner: champion === 0 ? undefined : (champion as TeamNumber),
    rounds: records.length,
    pointsByShape: TEAM_NUMBERS.map((team) =>
      totalsByShape(settlements, team, ({ points }) => points),
    ),
    countByShape: TEAM_NUMBERS.map((team) => totalsByShape(settlements, team, () => 1)),
    obstaclesReceived: obstaclesReceivedIn(records),
    firstToReset: firstToResetOf(records),
    snapshot: snapshotOf(records, snapshotRound),
  };
};
