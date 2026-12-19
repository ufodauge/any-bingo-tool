import type { TeamNumber, TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import { ownerOf, representativeColorOf } from "@any-bingo/contract/ports/teams.ts";
import { shuffleArrayWith, SplitMix64 } from "@any-bingo/contract/util/random.ts";
import {
  resumeAfterPick,
  settleRound,
  type Position,
  type Rules,
} from "@any-bingo/plugin-rule-shapes/settle.ts";
import { SHAPE_IDS, type ShapeId } from "@any-bingo/plugin-rule-shapes/shapes.ts";
import {
  emptyShapesState,
  freshSettlementsOf,
  keysOnBoard,
  scoreOf,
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
  readonly policies: readonly [Policy, Policy];
  readonly seed: number;
};

export type RoundRecord = {
  readonly round: number;
  readonly outerWinner: TeamNumber;
  readonly position: Position;
  readonly settlements: readonly Settlement[];
};

const opponentOf = (team: TeamNumber): TeamNumber => (team === 1 ? 2 : 1);

const emptyPosition = (side: number, invincibleStart: readonly number[]): Position => ({
  state: { ...emptyShapesState(), invincible: [[...invincibleStart], []] },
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
  teams: TEAMS,
  random: (...salt) => new SplitMix64(mixSeed(seed, ...salt)),
});

type Settled = { readonly position: Position; readonly settlements: readonly Settlement[] };

const settleWithPicks = (
  rules: Rules,
  placements: readonly Placement[],
  policies: readonly [Policy, Policy],
  rng: SplitMix64,
  start: Position,
  order: readonly TeamNumber[],
): Settled => {
  const settledOnce = settleRound(rules, start, order);
  const resume = ({ position, settlements }: Settled): Settled => {
    const { pending } = position.state;
    if (pending === undefined) return { position, settlements };
    const policy = policies[boardOfTeam(pending.team)]!;
    const obstacles = keysOnBoard(position.state.obstacles, boardOfTeam(pending.team));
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
    });
  };
  return resume({ position: settledOnce, settlements: freshSettlementsOf(settledOnce.state) });
};

export function* playRounds(setup: GameSetup): Generator<RoundRecord> {
  const { side, cap, firstTeamOuterWinRate, firstTeamInvincibleStart, policies, seed } = setup;
  const rules = rulesOf(side, seed);
  const placements = placementsOf(side);
  const rng = streamOf(seed, 1);
  let position = emptyPosition(
    side,
    shuffleArrayWith(
      Array.from({ length: side * side }, (_, key) => key),
      streamOf(seed, 2),
    ).slice(0, firstTeamInvincibleStart),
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
            i === 0 ? WINNER_PLACEMENTS : LOSER_PLACEMENTS,
            rng,
          ),
        ),
      withRound(position, round),
    );
    const settled = settleWithPicks(rules, placements, policies, rng, placed, order);
    position = settled.position;
    yield { round, outerWinner, position, settlements: settled.settlements };
    if (position.state.champion !== 0) return;
  }
}

export type FirstTo15 = TeamNumber | "tie" | "none";

export type GameResult = {
  readonly policies: readonly [Policy, Policy];
  readonly winner: TeamNumber | undefined;
  readonly rounds: number;
  readonly pointsByShape: readonly Readonly<Record<ShapeId, number>>[];
  readonly countByShape: readonly Readonly<Record<ShapeId, number>>[];
  readonly firstTo15: FirstTo15;
  readonly snapshot: Snapshot | undefined;
};

export type Snapshot = {
  readonly invincibleDifference: number;
  readonly scoreDifference: number;
};

const firstTo15Of = (records: readonly RoundRecord[]): FirstTo15 => {
  const reached = records.find(({ position }) => position.state.reset.status !== "dormant");
  if (reached === undefined) return "none";
  const { status, holder } = reached.position.state.reset;
  return status === "granted" ? opponentOf(holder as TeamNumber) : "tie";
};

const snapshotOf = (position: Position): Snapshot => ({
  invincibleDifference:
    keysOnBoard(position.state.invincible, 0).length -
    keysOnBoard(position.state.invincible, 1).length,
  scoreDifference: scoreOf(position.state, 1) - scoreOf(position.state, 2),
});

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
  const snapshotRecord = records.find(({ round }) => round === snapshotRound);
  return {
    policies: setup.policies,
    winner: champion === 0 ? undefined : (champion as TeamNumber),
    rounds: records.length,
    pointsByShape: TEAM_NUMBERS.map((team) =>
      totalsByShape(settlements, team, ({ points }) => points),
    ),
    countByShape: TEAM_NUMBERS.map((team) => totalsByShape(settlements, team, () => 1)),
    firstTo15: firstTo15Of(records),
    snapshot: snapshotRecord === undefined ? undefined : snapshotOf(snapshotRecord.position),
  };
};
