import { availableParallelism } from "node:os";
import { parseArgs } from "node:util";

import { SHAPE_IDS, type ShapeId } from "@any-bingo/plugin-rule-shapes/shapes.ts";

import type { GameResult, GameSetup } from "#/game.ts";
import { playGames } from "#/parallel.ts";
import { POLICY_IDS, policyOf, type PolicyId } from "#/policies.ts";
import { mixSeed } from "#/random.ts";
import { fixed, markdownTable, meanOf, percent, quantile, ratioOf, sumOf } from "#/stats.ts";

const SECTION_IDS = [
  "matchups",
  "rounds",
  "shapes",
  "comeback",
  "milestone",
  "invincible",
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

const EFFECT_LABELS: Readonly<Record<ShapeId, string>> = {
  triple: "トリプル (効果なし)",
  cube: "キューブ (お邪魔を 1 つ消す)",
  diamond: "ダイヤ (相手にお邪魔)",
  plus: "プラス (ランダムに 2 マス取る)",
  line: "ライン (お邪魔をすべて消す)",
  hold: "ホールド (無敵マス)",
};

const listOf = <T extends string>(text: string, allowed: readonly T[], name: string): T[] =>
  text.split(",").map((item) => {
    const found = allowed.find((candidate) => candidate === item.trim());
    if (found === undefined) throw new Error(`--${name}: ${item} (${allowed.join(", ")})`);
    return found;
  });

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
      "snapshot-round": { type: "string", default: "20" },
      "sweep-rates": { type: "string", default: "0.5,0.55,0.6,0.7" },
      "invincible-starts": { type: "string", default: "0,1,2,3" },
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
    workers: Number(values.workers),
    sections: listOf(values.sections, SECTION_IDS, "sections"),
  };
};

const seatOf = (gameIndex: number): 1 | 2 => (gameIndex % 2 === 0 ? 1 : 2);

type Condition = { readonly winRate: number; readonly invincibleStart: number };

const setupOf = (
  options: Options,
  first: PolicyId,
  second: PolicyId,
  gameIndex: number,
  { winRate, invincibleStart }: Condition,
): GameSetup => {
  const firstPolicy = policyOf(first);
  const secondPolicy = policyOf(second);
  return {
    side: options.side,
    cap: options.cap,
    firstTeamOuterWinRate: winRate,
    firstTeamInvincibleStart: invincibleStart,
    policies: seatOf(gameIndex) === 1 ? [firstPolicy, secondPolicy] : [secondPolicy, firstPolicy],
    seed: mixSeed(
      options.seed,
      POLICY_IDS.indexOf(first),
      POLICY_IDS.indexOf(second),
      gameIndex,
      Math.round(winRate * 1000),
      invincibleStart,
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

const baseCondition = (options: Options): Condition => ({
  winRate: options.winRate,
  invincibleStart: 0,
});

const allMatchupRequests = (options: Options): MatchupRequest[] =>
  options.policies.flatMap((first, i) =>
    options.policies
      .slice(i)
      .map((second) => ({ first, second, condition: baseCondition(options) })),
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
    `### 2. 30 点までのラウンド数 (同じ方針どうし、打ち切り ${options.cap} ラウンド)`,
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
    EFFECT_LABELS[shape],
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

const comebackSection = async (options: Options): Promise<string> => {
  const requests = options.sweepRates.flatMap((rate) =>
    options.policies.map((policy) => ({
      first: policy,
      second: policy,
      condition: { winRate: rate, invincibleStart: 0 },
    })),
  );
  const matchups = await playMatchups(options, requests);
  const rows = options.sweepRates.map((rate) => [
    percent(rate),
    ...options.policies.map((policy) =>
      percent(
        team1WinRate(
          matchups.find((m) => m.first === policy && m.condition.winRate === rate)?.games ?? [],
        ),
      ),
    ),
  ]);
  return [
    "### 4. 外のゲームの勝率と、このルールの勝率 (同じ方針どうし、1 番のチームの勝率)",
    markdownTable(["外のゲームの勝率", ...options.policies], rows),
    "外の勝率より高ければ、外の勝ちがこのルールで増幅されている (追い上げが効いていない)。50% に近いほど、外の勝敗を打ち消している。",
  ].join("\n\n");
};

const milestoneSection = (options: Options, matchups: readonly Matchup[]): string => {
  const rows = options.policies.map((policy) => {
    const games = decided(selfPlay(matchups, policy)).filter(
      ({ firstTo15 }) => firstTo15 !== "none",
    );
    const single = games.filter(({ firstTo15 }) => firstTo15 !== "tie");
    return [
      policy,
      percent(
        ratioOf(
          single.filter(({ firstTo15, winner }) => firstTo15 === winner).length,
          single.length,
        ),
      ),
      percent(ratioOf(games.length - single.length, games.length)),
      fixed(meanOf(games.map(({ rounds }) => rounds))),
    ];
  });
  return [
    "### 5. 15 点に先に届いたチームが勝つ割合 (同じ方針どうし)",
    markdownTable(
      ["方針", "先に届いた方が勝つ", "同時 (どちらが低いか決まらない)", "平均ラウンド"],
      rows,
    ),
    "同じラウンドで両方が 15 点に届いたときは、勝者側から処理する順で先に届いた方とする。",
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

const interventionTable = async (options: Options): Promise<string> => {
  const requests = options.invincibleStarts.flatMap((invincibleStart) =>
    options.policies.map((policy) => ({
      first: policy,
      second: policy,
      condition: { winRate: options.winRate, invincibleStart },
    })),
  );
  const matchups = await playMatchups(options, requests);
  const rows = options.invincibleStarts.map((start) => [
    String(start),
    ...options.policies.map((policy) =>
      percent(
        team1WinRate(
          matchups.find((m) => m.first === policy && m.condition.invincibleStart === start)
            ?.games ?? [],
        ),
      ),
    ),
  ]);
  return [
    "#### 6-2. 1 番のチームに、最初から無敵マスを置いたときの 1 番のチームの勝率 (同じ方針どうし)",
    markdownTable(["最初の無敵マス", ...options.policies], rows),
    "無敵マスは、盤面のランダムなマスに最初から置く (自分の色で塗られ、形に何度でも使える)。",
  ].join("\n\n");
};

const invincibleSection = async (options: Options, matchups: readonly Matchup[]): Promise<string> =>
  [
    "### 6. 無敵マスの数と勝率",
    observedInvincibleTable(options, matchups),
    await interventionTable(options),
  ].join("\n\n");

const main = async (): Promise<void> => {
  const options = optionsOf(process.argv.slice(2));
  const needsMatchups = options.sections.some((section) => section !== "comeback");
  const matchups = needsMatchups ? await playMatchups(options, allMatchupRequests(options)) : [];
  const sections: Readonly<Record<SectionId, () => string | Promise<string>>> = {
    matchups: () => matchupSection(options, matchups),
    rounds: () => roundsSection(options, matchups),
    shapes: () => shapesSection(options, matchups),
    comeback: () => comebackSection(options),
    milestone: () => milestoneSection(options, matchups),
    invincible: () => invincibleSection(options, matchups),
  };
  console.log(
    `## 条件\n\n試合数 ${options.games} (各対戦)、種 ${options.seed}、盤面 ${options.side}x${options.side}、外のゲームの勝率 ${percent(options.winRate)} (1 番のチーム)、打ち切り ${options.cap} ラウンド\n`,
  );
  for (const id of SECTION_IDS.filter((section) => options.sections.includes(section))) {
    console.log(`${await sections[id]()}\n`);
  }
};

await main();
