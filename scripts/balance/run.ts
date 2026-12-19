import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";

import {
  DEFAULT_EFFECT_SETUP,
  EFFECT_IDS,
  effectOfShape,
  withShapeEffect,
  type EffectId,
  type EffectSetup,
} from "@any-bingo/plugin-rule-shapes/effects.ts";
import { shapesMessages } from "@any-bingo/plugin-rule-shapes/messages.ts";
import {
  DEFAULT_SCORING,
  resetScoreHalfOf,
  SHAPE_POINTS_MAX,
  SHAPE_POINTS_MIN,
  withResetScore,
  withShapePoints,
  withWinScore,
  type Scoring,
} from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { SHAPE_IDS, type ShapeId } from "@any-bingo/plugin-rule-shapes/shapes.ts";

import type { GameResult, GameSetup } from "#/game.ts";
import { playGames } from "#/parallel.ts";
import { DEFAULT_JAM_WEIGHT, POLICY_IDS, policyOf, type PolicyId } from "#/policies.ts";
import { mixSeed } from "#/random.ts";
import { fixed, markdownTable, meanOf, percent, quantile, ratioOf, sumOf } from "#/stats.ts";

const SECTION_IDS = [
  "matchups",
  "rounds",
  "shapes",
  "comeback",
  "milestone",
  "invincible",
  "obstacle",
  "triple-jam",
] as const;

type SectionId = (typeof SECTION_IDS)[number];

type Options = {
  readonly games: number;
  readonly seed: number;
  readonly side: number;
  readonly winRate: number;
  readonly cap: number;
  readonly policies: readonly PolicyId[];
  readonly snapshotRound: number;
  readonly sweepRates: readonly number[];
  readonly invincibleStarts: readonly number[];
  readonly obstacleStarts: readonly number[];
  readonly jamWeight: number;
  readonly scoring: Scoring;
  readonly effectSetup: EffectSetup;
  readonly workers: number;
  readonly sections: readonly SectionId[];
};

const SHAPE_LABELS: Readonly<Record<ShapeId, string>> = {
  triple: "トリプル",
  cube: "キューブ",
  diamond: "ダイヤ",
  plus: "プラス",
  line: "ライン",
  hold: "ホールド",
};

const effectLabelOf = (effectSetup: EffectSetup, shape: ShapeId): string =>
  `${SHAPE_LABELS[shape]} (${shapesMessages.effectNames[effectOfShape(effectSetup, shape)]})`;

const listOf = <T extends string>(text: string, allowed: readonly T[], name: string): T[] =>
  text.split(",").map((item) => {
    const found = allowed.find((candidate) => candidate === item.trim());
    if (found === undefined) throw new Error(`--${name}: ${item} (${allowed.join(", ")})`);
    return found;
  });

const shapePointsEntriesOf = (text: string): [ShapeId, number][] =>
  (text.trim() === "" ? [] : text.split(",")).map((item) => {
    const [name = "", value = ""] = item.split("=").map((part) => part.trim());
    const shape = SHAPE_IDS.find((id) => id === name);
    const points = Number(value);
    if (shape === undefined || !Number.isInteger(points)) {
      throw new Error(
        `--points: ${item} (${SHAPE_IDS.join(", ")} = ${SHAPE_POINTS_MIN}..${SHAPE_POINTS_MAX})`,
      );
    }
    return [shape, points];
  });

const effectEntriesOf = (text: string): [ShapeId, EffectId][] =>
  (text.trim() === "" ? [] : text.split(",")).map((item) => {
    const [name = "", value = ""] = item.split("=").map((part) => part.trim());
    const shape = SHAPE_IDS.find((id) => id === name);
    const effect = EFFECT_IDS.find((id) => id === value);
    if (shape === undefined || effect === undefined) {
      throw new Error(`--effects: ${item} (${SHAPE_IDS.join(", ")} = ${EFFECT_IDS.join(", ")})`);
    }
    return [shape, effect];
  });

const effectSetupOf = (effects: string | undefined): EffectSetup =>
  effectEntriesOf(effects ?? "").reduce((setup, [shape, effect]) => {
    const changed = withShapeEffect(setup, shape, effect);
    if (changed === setup && effectOfShape(setup, shape) !== effect) {
      throw new Error(`--effects: ${shape} cannot have ${effect} (no center)`);
    }
    return changed;
  }, DEFAULT_EFFECT_SETUP);

const scoringOf = (
  winScore: string | undefined,
  resetScore: string | undefined,
  points: string | undefined,
): Scoring => {
  const won = withWinScore(
    DEFAULT_SCORING,
    winScore === undefined ? DEFAULT_SCORING.winScore : Number(winScore),
  );
  const reset = withResetScore(
    won,
    resetScore === undefined ? resetScoreHalfOf(won.winScore) : Number(resetScore),
  );
  return shapePointsEntriesOf(points ?? "").reduce(
    (scoring, [shape, value]) => withShapePoints(scoring, shape, value),
    reset,
  );
};

const optionsOf = (argv: readonly string[]): Options => {
  const { values } = parseArgs({
    args: [...argv],
    options: {
      games: { type: "string", default: "1000" },
      seed: { type: "string", default: "1" },
      side: { type: "string", default: "7" },
      "win-rate": { type: "string", default: "0.5" },
      cap: { type: "string", default: "200" },
      policies: { type: "string", default: POLICY_IDS.join(",") },
      "snapshot-round": { type: "string", default: "10" },
      "sweep-rates": { type: "string", default: "0.5,0.55,0.6,0.7" },
      "invincible-starts": { type: "string", default: "0,1,2,3" },
      "obstacle-starts": { type: "string", default: "0,1,2,3" },
      "win-score": { type: "string" },
      "reset-score": { type: "string" },
      points: { type: "string" },
      effects: { type: "string" },
      "jam-weight": { type: "string", default: String(DEFAULT_JAM_WEIGHT) },
      workers: { type: "string", default: String(availableParallelism()) },
      sections: { type: "string", default: SECTION_IDS.join(",") },
    },
  });
  return {
    games: Number(values.games),
    seed: Number(values.seed),
    side: Number(values.side),
    winRate: Number(values["win-rate"]),
    cap: Number(values.cap),
    policies: listOf(values.policies, POLICY_IDS, "policies"),
    snapshotRound: Number(values["snapshot-round"]),
    sweepRates: values["sweep-rates"].split(",").map(Number),
    invincibleStarts: values["invincible-starts"].split(",").map(Number),
    obstacleStarts: values["obstacle-starts"].split(",").map(Number),
    jamWeight: Number(values["jam-weight"]),
    scoring: scoringOf(values["win-score"], values["reset-score"], values.points),
    effectSetup: effectSetupOf(values.effects),
    workers: Number(values.workers),
    sections: listOf(values.sections, SECTION_IDS, "sections"),
  };
};

const seatOf = (gameIndex: number): 1 | 2 => (gameIndex % 2 === 0 ? 1 : 2);

type Condition = {
  readonly winRate: number;
  readonly invincibleStart: number;
  readonly obstacleStart: number;
  readonly obstacleNearCenter: boolean;
  readonly tripleJam: boolean;
};

const setupOf = (
  options: Options,
  first: PolicyId,
  second: PolicyId,
  gameIndex: number,
  { winRate, invincibleStart, obstacleStart, obstacleNearCenter, tripleJam }: Condition,
): GameSetup => {
  const firstPolicy = policyOf(first, options.scoring.shapePoints, options.jamWeight);
  const secondPolicy = policyOf(second, options.scoring.shapePoints, options.jamWeight);
  return {
    side: options.side,
    cap: options.cap,
    firstTeamOuterWinRate: winRate,
    firstTeamInvincibleStart: invincibleStart,
    firstTeamObstacleStart: obstacleStart,
    obstacleStartNearCenter: obstacleNearCenter,
    tripleJam,
    scoring: options.scoring,
    effectSetup: options.effectSetup,
    policies: seatOf(gameIndex) === 1 ? [firstPolicy, secondPolicy] : [secondPolicy, firstPolicy],
    seed: mixSeed(
      options.seed,
      POLICY_IDS.indexOf(first),
      POLICY_IDS.indexOf(second),
      gameIndex,
      Math.round(winRate * 1000),
      invincibleStart,
      obstacleStart,
      obstacleNearCenter ? 1 : 0,
      tripleJam ? 1 : 0,
    ),
  };
};

type Matchup = {
  readonly first: PolicyId;
  readonly second: PolicyId;
  readonly condition: Condition;
  readonly games: readonly GameResult[];
};

type MatchupRequest = Omit<Matchup, "games">;

const playMatchups = async (
  options: Options,
  requests: readonly MatchupRequest[],
): Promise<Matchup[]> => {
  const setups = requests.map(({ first, second, condition }) =>
    Array.from({ length: options.games }, (_, gameIndex) =>
      setupOf(options, first, second, gameIndex, condition),
    ),
  );
  const games = await playGames(setups.flat(), options.snapshotRound, options.workers);
  return requests.map((request, i) => ({
    ...request,
    games: games.slice(i * options.games, (i + 1) * options.games),
  }));
};

const conditionOf = (overrides: Partial<Condition>): Condition => ({
  winRate: 0.5,
  invincibleStart: 0,
  obstacleStart: 0,
  obstacleNearCenter: false,
  tripleJam: false,
  ...overrides,
});

const baseCondition = (options: Options, overrides: Partial<Condition> = {}): Condition =>
  conditionOf({ winRate: options.winRate, ...overrides });

const allMatchupRequests = (
  options: Options,
  overrides: Partial<Condition> = {},
): MatchupRequest[] =>
  options.policies.flatMap((first, i) =>
    options.policies
      .slice(i)
      .map((second) => ({ first, second, condition: baseCondition(options, overrides) })),
  );

const decided = (games: readonly GameResult[]): GameResult[] =>
  games.filter(({ winner }) => winner !== undefined);

const firstPolicyWinRate = ({ first, second, games }: Matchup): number => {
  const played = decided(games);
  const wins =
    first === second
      ? played.filter(({ winner }) => winner === 1)
      : played.filter(({ winner, policies }) => policies[(winner ?? 1) - 1]?.id === first);
  return ratioOf(wins.length, played.length);
};

const winRateAgainst = (matchups: readonly Matchup[], row: PolicyId, column: PolicyId): number => {
  const direct = matchups.find(({ first, second }) => first === row && second === column);
  if (direct !== undefined) return firstPolicyWinRate(direct);
  const reverse = matchups.find(({ first, second }) => first === column && second === row);
  return reverse === undefined ? NaN : 1 - firstPolicyWinRate(reverse);
};

const gamesOf = (matchups: readonly Matchup[], policy: PolicyId): GameResult[] =>
  matchups
    .filter(({ first, second }) => first === policy || second === policy)
    .flatMap(({ games }) => games);

const selfPlay = (matchups: readonly Matchup[], policy: PolicyId): readonly GameResult[] =>
  matchups.find(({ first, second }) => first === policy && second === policy)?.games ?? [];

const cappedRate = (games: readonly GameResult[]): number =>
  ratioOf(games.filter(({ winner }) => winner === undefined).length, games.length);

const matchupSection = (options: Options, matchups: readonly Matchup[]): string => {
  const rows = options.policies.map((row) => {
    const rates = options.policies.map((column) => winRateAgainst(matchups, row, column));
    const others = rates.filter((_, i) => options.policies[i] !== row);
    return [
      row,
      ...rates.map(percent),
      percent(meanOf(others)),
      percent(cappedRate(gamesOf(matchups, row))),
    ];
  });
  return [
    "### 1. 方針どうしの対戦表 (行の方針の勝率)",
    markdownTable(["行 \\ 列", ...options.policies, "他との平均", "打ち切り"], rows),
    "同じ方針どうし (対角線) は、1 番のチームの勝率。打ち切りの試合は勝率の分母に入れない。",
  ].join("\n\n");
};

const roundsSection = (options: Options, matchups: readonly Matchup[]): string => {
  const rows = options.policies.map((policy) => {
    const games = selfPlay(matchups, policy);
    const rounds = decided(games).map(({ rounds: count }) => count);
    return [
      policy,
      fixed(meanOf(rounds)),
      fixed(quantile(rounds, 0.5)),
      fixed(quantile(rounds, 0.1)),
      fixed(quantile(rounds, 0.9)),
      percent(cappedRate(games)),
    ];
  });
  return [
    `### 2. ${options.scoring.winScore} 点までのラウンド数 (同じ方針どうし、打ち切り ${options.cap} ラウンド)`,
    markdownTable(["方針", "平均", "中央値", "10%", "90%", "打ち切り"], rows),
  ].join("\n\n");
};

const shapeTotals = (
  games: readonly GameResult[],
  policy: PolicyId,
  pick: (game: GameResult, team: number) => Readonly<Record<ShapeId, number>>,
): { totals: Record<ShapeId, number>; teamGames: number } => {
  const seats = games.flatMap((game) =>
    game.policies.flatMap(({ id }, team) => (id === policy ? [{ game, team }] : [])),
  );
  return {
    teamGames: seats.length,
    totals: Object.fromEntries(
      SHAPE_IDS.map((shape) => [
        shape,
        sumOf(seats.map(({ game, team }) => pick(game, team)[shape] ?? 0)),
      ]),
    ) as Record<ShapeId, number>,
  };
};

const shapesSection = (options: Options, matchups: readonly Matchup[]): string => {
  const perPolicy = options.policies.map((policy) => ({
    policy,
    points: shapeTotals(gamesOf(matchups, policy), policy, (g, t) => g.pointsByShape[t]!),
    counts: shapeTotals(gamesOf(matchups, policy), policy, (g, t) => g.countByShape[t]!),
  }));
  const shareRows = SHAPE_IDS.map((shape) => [
    SHAPE_LABELS[shape],
    ...perPolicy.map(({ points }) =>
      percent(points.totals[shape] / sumOf(SHAPE_IDS.map((id) => points.totals[id]))),
    ),
  ]);
  const countRows = SHAPE_IDS.map((shape) => [
    effectLabelOf(options.effectSetup, shape),
    ...perPolicy.map(({ counts }) => fixed(counts.totals[shape] / counts.teamGames, 2)),
  ]);
  return [
    "### 3. 形ごとの得点の割合と、効果の発生数",
    "得点の割合 (その方針が出した全試合、全点数のうち)",
    markdownTable(["形", ...options.policies], shareRows),
    "1 試合・1 チームあたりの発生数 (できた形の数 = 効果の発生数。お邪魔を置く・消す効果は、置けた・消せたかによらず数える)",
    markdownTable(["形 (効果)", ...options.policies], countRows),
  ].join("\n\n");
};

const team1WinRate = (games: readonly GameResult[]): number => {
  const played = decided(games);
  return ratioOf(played.filter(({ winner }) => winner === 1).length, played.length);
};

const sweepMatchups = (options: Options, tripleJam: boolean): Promise<Matchup[]> =>
  playMatchups(
    options,
    options.sweepRates.flatMap((rate) =>
      options.policies.map((policy) => ({
        first: policy,
        second: policy,
        condition: conditionOf({ winRate: rate, tripleJam }),
      })),
    ),
  );

const sweepRateOf = (matchups: readonly Matchup[], policy: PolicyId, rate: number): number =>
  team1WinRate(
    matchups.find((m) => m.first === policy && m.condition.winRate === rate)?.games ?? [],
  );

const comebackSection = (options: Options, matchups: readonly Matchup[]): string =>
  [
    "### 4. 外のゲームの勝率と、このルールの勝率 (同じ方針どうし、1 番のチームの勝率)",
    markdownTable(
      ["外のゲームの勝率", ...options.policies],
      options.sweepRates.map((rate) => [
        percent(rate),
        ...options.policies.map((policy) => percent(sweepRateOf(matchups, policy, rate))),
      ]),
    ),
    "外の勝率より高ければ、外の勝ちがこのルールで増幅されている (追い上げが効いていない)。50% に近いほど、外の勝敗を打ち消している。",
  ].join("\n\n");

const milestoneSection = (options: Options, matchups: readonly Matchup[]): string => {
  const rows = options.policies.map((policy) => {
    const games = decided(selfPlay(matchups, policy)).filter(
      ({ firstToReset }) => firstToReset !== "none",
    );
    const single = games.filter(({ firstToReset }) => firstToReset !== "tie");
    return [
      policy,
      percent(
        ratioOf(
          single.filter(({ firstToReset, winner }) => firstToReset === winner).length,
          single.length,
        ),
      ),
      percent(ratioOf(games.length - single.length, games.length)),
      fixed(meanOf(games.map(({ rounds }) => rounds))),
    ];
  });
  return [
    `### 5. ${options.scoring.resetScore} 点 (リセット点) に先に届いたチームが勝つ割合 (同じ方針どうし)`,
    markdownTable(
      ["方針", "先に届いた方が勝つ", "同時 (どちらが低いか決まらない)", "平均ラウンド"],
      rows,
    ),
    `同じラウンドで両方が ${options.scoring.resetScore} 点に届いたときは、勝者側から処理する順で先に届いた方とする。`,
  ].join("\n\n");
};

const INVINCIBLE_BUCKETS = [-2, -1, 0, 1, 2] as const;

const bucketOf = (difference: number): number =>
  Math.max(INVINCIBLE_BUCKETS[0], Math.min(INVINCIBLE_BUCKETS.at(-1)!, difference));

const bucketLabel = (bucket: number): string =>
  bucket === INVINCIBLE_BUCKETS[0]
    ? "-2 以下"
    : bucket === INVINCIBLE_BUCKETS.at(-1)
      ? "+2 以上"
      : bucket > 0
        ? `+${bucket}`
        : String(bucket);

const observedInvincibleTable = (options: Options, matchups: readonly Matchup[]): string => {
  const samples = options.policies.map((policy) =>
    decided(selfPlay(matchups, policy)).flatMap((game) =>
      game.snapshot === undefined ? [] : [{ ...game.snapshot, won: game.winner === 1 }],
    ),
  );
  const rows = INVINCIBLE_BUCKETS.map((bucket) => [
    bucketLabel(bucket),
    ...samples.map((all) => {
      const inBucket = all.filter(
        ({ invincibleDifference }) => bucketOf(invincibleDifference) === bucket,
      );
      const rate = percent(ratioOf(inBucket.filter(({ won }) => won).length, inBucket.length));
      const scoreGap = fixed(meanOf(inBucket.map(({ scoreDifference }) => scoreDifference)));
      return `${rate} (n=${inBucket.length}, 点差 ${scoreGap})`;
    }),
  ]);
  return [
    `#### 6-1. ${options.snapshotRound} ラウンド終了時点の無敵マスの数の差 (1 番 − 2 番) ごとの、1 番のチームの勝率 (同じ方針どうし)`,
    markdownTable(["無敵マスの差", ...options.policies], rows),
    "セルは 勝率 (試合数、その時点の点差の平均)。点差も同時に動くので、無敵マスだけの効果ではない。",
  ].join("\n\n");
};

type StartKind = "invincible" | "obstacle" | "obstacle-center";

const START_KINDS: readonly StartKind[] = ["invincible", "obstacle", "obstacle-center"];

const startsOf = (options: Options, kind: StartKind): readonly number[] =>
  kind === "invincible" ? options.invincibleStarts : options.obstacleStarts;

const conditionOfStart = (kind: StartKind, start: number): Partial<Condition> => ({
  invincibleStart: kind === "invincible" ? start : 0,
  obstacleStart: kind === "invincible" ? 0 : start,
  obstacleNearCenter: kind === "obstacle-center",
});

const startMatchups = (options: Options): Promise<Matchup[]> =>
  playMatchups(
    options,
    START_KINDS.flatMap((kind) =>
      startsOf(options, kind).flatMap((start) =>
        options.policies.map((policy) => ({
          first: policy,
          second: policy,
          condition: baseCondition(options, conditionOfStart(kind, start)),
        })),
      ),
    ),
  );

const startRateOf = (
  matchups: readonly Matchup[],
  policy: PolicyId,
  kind: StartKind,
  start: number,
): number => {
  const wanted = conditionOf(conditionOfStart(kind, start));
  return team1WinRate(
    matchups.find(
      ({ first, condition }) =>
        first === policy &&
        condition.invincibleStart === wanted.invincibleStart &&
        condition.obstacleStart === wanted.obstacleStart &&
        condition.obstacleNearCenter === wanted.obstacleNearCenter,
    )?.games ?? [],
  );
};

const interventionTable = (options: Options, matchups: readonly Matchup[]): string =>
  [
    "#### 6-2. 1 番のチームに、最初から無敵マスを置いたときの 1 番のチームの勝率 (同じ方針どうし)",
    markdownTable(
      ["最初の無敵マス", ...options.policies],
      options.invincibleStarts.map((start) => [
        String(start),
        ...options.policies.map((policy) =>
          percent(startRateOf(matchups, policy, "invincible", start)),
        ),
      ]),
    ),
    "無敵マスは、盤面のランダムなマスに最初から置く (自分の色で塗られ、形に何度でも使える)。",
  ].join("\n\n");

const invincibleSection = (
  options: Options,
  matchups: readonly Matchup[],
  starts: readonly Matchup[],
): string =>
  [
    "### 6. 無敵マスの数と勝率",
    observedInvincibleTable(options, matchups),
    interventionTable(options, starts),
  ].join("\n\n");

const DIFFERENCE_BUCKETS = [-3, -2, -1, 0, 1, 2, 3] as const;

const differenceBucketOf = (difference: number): number =>
  Math.max(DIFFERENCE_BUCKETS[0], Math.min(DIFFERENCE_BUCKETS.at(-1)!, difference));

const differenceLabel = (bucket: number): string =>
  bucket === DIFFERENCE_BUCKETS[0]
    ? "-3 以下"
    : bucket === DIFFERENCE_BUCKETS.at(-1)
      ? "+3 以上"
      : bucket > 0
        ? `+${bucket}`
        : String(bucket);

const obstaclesPerTeamGame = (games: readonly GameResult[]): number =>
  meanOf(games.flatMap(({ obstaclesReceived }) => [...obstaclesReceived]));

const obstaclesObservedTables = (options: Options, matchups: readonly Matchup[]): string => {
  const meanRows = [
    [
      "置かれたお邪魔 (1 試合・1 チーム)",
      ...options.policies.map((policy) =>
        fixed(obstaclesPerTeamGame(selfPlay(matchups, policy)), 2),
      ),
    ],
    [
      "ダイヤ (1 試合・1 チーム)",
      ...options.policies.map((policy) => {
        const games = selfPlay(matchups, policy);
        return fixed(
          meanOf(games.flatMap(({ countByShape }) => countByShape.map(({ diamond }) => diamond))),
          2,
        );
      }),
    ],
  ];
  const samples = options.policies.map((policy) =>
    decided(selfPlay(matchups, policy)).flatMap((game) =>
      game.snapshot === undefined ? [] : [{ ...game.snapshot, won: game.winner === 1 }],
    ),
  );
  const rows = DIFFERENCE_BUCKETS.map((bucket) => [
    differenceLabel(bucket),
    ...samples.map((all) => {
      const inBucket = all.filter(
        ({ obstaclesReceivedDifference }) =>
          differenceBucketOf(obstaclesReceivedDifference) === bucket,
      );
      const rate = percent(ratioOf(inBucket.filter(({ won }) => won).length, inBucket.length));
      const scoreGap = fixed(meanOf(inBucket.map(({ scoreDifference }) => scoreDifference)));
      return `${rate} (n=${inBucket.length}, 点差 ${scoreGap})`;
    }),
  ]);
  return [
    "#### 7-1. 置かれたお邪魔の数 (同じ方針どうし)",
    markdownTable(["", ...options.policies], meanRows),
    `#### 7-2. ${options.snapshotRound} ラウンド終了時点までに置かれたお邪魔の数の差 (1 番 − 2 番) ごとの、1 番のチームの勝率 (同じ方針どうし)`,
    markdownTable(["お邪魔の差", ...options.policies], rows),
    "セルは 勝率 (試合数、その時点の点差の平均)。お邪魔を多く置かれた側は負けやすいはずだが、点差も同時に動くので、お邪魔だけの効果ではない。お邪魔の数は、各チームの精算の前後でお邪魔マスの集合を比べて数える (置いた直後に同じ精算の中で消えたものは数えない)。",
  ].join("\n\n");
};

const obstacleInterventionTable = (options: Options, starts: readonly Matchup[]): string => {
  const baseline = (policy: PolicyId) => startRateOf(starts, policy, "invincible", 0);
  const deltaCell = (policy: PolicyId, kind: StartKind, start: number) => {
    const rate = startRateOf(starts, policy, kind, start);
    const delta = (rate - baseline(policy)) * 100;
    return `${percent(rate)} (${delta >= 0 ? "+" : ""}${fixed(delta)}pt)`;
  };
  const rows = [
    ...options.obstacleStarts
      .filter((start) => start > 0)
      .map((start) => [
        `お邪魔 ${start} 個 (ランダム)`,
        ...options.policies.map((policy) => deltaCell(policy, "obstacle", start)),
      ]),
    ...options.obstacleStarts
      .filter((start) => start > 0)
      .map((start) => [
        `お邪魔 ${start} 個 (中央から)`,
        ...options.policies.map((policy) => deltaCell(policy, "obstacle-center", start)),
      ]),
    ...options.invincibleStarts
      .filter((start) => start > 0)
      .map((start) => [
        `無敵マス ${start} 個`,
        ...options.policies.map((policy) => deltaCell(policy, "invincible", start)),
      ]),
  ];
  const ratioRowOf = (label: string, kind: StartKind) => [
    label,
    ...options.policies.map((policy) => {
      const lost = baseline(policy) - startRateOf(starts, policy, kind, 1);
      const gained = startRateOf(starts, policy, "invincible", 1) - baseline(policy);
      return fixed(lost / gained, 2);
    }),
  ];
  return [
    "#### 7-3. 1 番のチームに、最初からお邪魔を置いたときの 1 番のチームの勝率 (同じ方針どうし)",
    markdownTable(
      ["最初に置くもの", ...options.policies],
      [
        ...rows,
        ratioRowOf("お邪魔 1 個 (ランダム) の損 ÷ 無敵マス 1 個の得", "obstacle"),
        ratioRowOf("お邪魔 1 個 (中央から) の損 ÷ 無敵マス 1 個の得", "obstacle-center"),
      ],
    ),
    `セルは 1 番のチームの勝率 (お邪魔・無敵マスなしの ${percent(options.winRate)} 条件との差)。お邪魔は 1 番のチームの盤面に最初から置く。ランダムは空きマスのどこか、中央からは盤面の中央に近いマスから順に置く (置けない・形に使えない。キューブやラインで消せる)。無敵マスの行は 6-2 と同じ値。比が 1 より大きければ、お邪魔 1 個の損が無敵マス 1 個の得より大きい。`,
  ].join("\n\n");
};

const obstacleSection = (
  options: Options,
  matchups: readonly Matchup[],
  starts: readonly Matchup[],
): string =>
  [
    "### 7. お邪魔 (相手の盤面を妨害する効果) の強さ",
    obstaclesObservedTables(options, matchups),
    obstacleInterventionTable(options, starts),
  ].join("\n\n");

const tripleJamSection = async (
  options: Options,
  matchups: readonly Matchup[],
  baseSweep: readonly Matchup[],
  variantSweep: readonly Matchup[],
): Promise<string> => {
  const variant = await playMatchups(options, allMatchupRequests(options, { tripleJam: true }));
  const pair = (before: string, after: string) => `${before} → ${after}`;
  const rows = options.policies.map((policy) => {
    const rounds = (all: readonly Matchup[]) =>
      fixed(meanOf(decided(selfPlay(all, policy)).map(({ rounds: count }) => count)));
    const others = (all: readonly Matchup[]) =>
      percent(
        meanOf(
          options.policies
            .filter((column) => column !== policy)
            .map((column) => winRateAgainst(all, policy, column)),
        ),
      );
    return [
      policy,
      pair(rounds(matchups), rounds(variant)),
      pair(others(matchups), others(variant)),
      ...[0.55, 0.6].map((rate) =>
        pair(
          percent(sweepRateOf(baseSweep, policy, rate)),
          percent(sweepRateOf(variantSweep, policy, rate)),
        ),
      ),
      pair(
        fixed(obstaclesPerTeamGame(selfPlay(matchups, policy)), 2),
        fixed(obstaclesPerTeamGame(selfPlay(variant, policy)), 2),
      ),
    ];
  });
  return [
    "### 8. 変種: トリプルが相手にお邪魔を置く (位置は斜めの真ん中と同じ位置)",
    "ルールのコードは変えず、スクリプトの中で、各チームの精算の前に盤面のトリプルを探し (`findShapes`)、精算のあとに相手の盤面の空きマスへお邪魔を置く。同じ精算の中で、プラスなどの効果のあとにできたトリプルは数えない。",
    markdownTable(
      [
        "方針",
        "平均ラウンド (同じ方針どうし)",
        "他との平均勝率",
        "外 55% のときの勝率",
        "外 60% のときの勝率",
        "置かれたお邪魔 (1 試合・1 チーム)",
      ],
      rows,
    ),
    "セルは 現行ルール → 変種。",
    matchupSection({ ...options }, variant).replace(
      "### 1. 方針どうしの対戦表",
      "#### 8-1. 変種での方針どうしの対戦表",
    ),
  ].join("\n\n");
};

const lazily = <T>(load: () => Promise<T>): (() => Promise<T>) => {
  let loaded: Promise<T> | undefined;
  return () => (loaded ??= load());
};

const main = async (): Promise<void> => {
  const options = optionsOf(process.argv.slice(2));
  const needsMatchups = options.sections.some((section) => section !== "comeback");
  const matchups = needsMatchups ? await playMatchups(options, allMatchupRequests(options)) : [];
  const starts = lazily(() => startMatchups(options));
  const baseSweep = lazily(() => sweepMatchups(options, false));
  const variantSweep = lazily(() => sweepMatchups(options, true));
  const sections: Readonly<Record<SectionId, () => string | Promise<string>>> = {
    matchups: () => matchupSection(options, matchups),
    rounds: async () => roundsSection(options, matchups),
    shapes: () => shapesSection(options, matchups),
    comeback: async () => comebackSection(options, await baseSweep()),
    milestone: () => milestoneSection(options, matchups),
    invincible: async () => invincibleSection(options, matchups, await starts()),
    obstacle: async () => obstacleSection(options, matchups, await starts()),
    "triple-jam": async () =>
      tripleJamSection(options, matchups, await baseSweep(), await variantSweep()),
  };
  console.log(
    `## 条件\n\n試合数 ${options.games} (各対戦)、種 ${options.seed}、盤面 ${options.side}x${options.side}、勝ち点 ${options.scoring.winScore}、リセット点 ${options.scoring.resetScore}、形の点 ${SHAPE_IDS.map((id) => `${SHAPE_LABELS[id]} ${options.scoring.shapePoints[id]}`).join("・")}、形の効果 ${SHAPE_IDS.map((id) => effectLabelOf(options.effectSetup, id)).join("・")}、外のゲームの勝率 ${percent(options.winRate)} (1 番のチーム)、打ち切り ${options.cap} ラウンド、お邪魔の重み ${options.jamWeight}\n`,
  );
  for (const id of SECTION_IDS.filter((section) => options.sections.includes(section))) {
    console.log(`${await sections[id]()}\n`);
  }
};

await main();
