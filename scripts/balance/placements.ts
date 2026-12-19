import { keyAt } from "@any-bingo/plugin-rule-shapes/grid.ts";
import { DEFAULT_SCORING, type Scoring } from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { SHAPE_IDS, SHAPE_PATTERNS, type ShapeId } from "@any-bingo/plugin-rule-shapes/shapes.ts";

import { rangeOf } from "#/random.ts";

export type Placement = {
  readonly id: ShapeId;
  readonly filled: readonly number[];
  readonly vacant: readonly number[];
};

export type BoardView = {
  readonly owned: readonly boolean[];
  readonly free: readonly boolean[];
  readonly invincible: ReadonlySet<number>;
};

export type OpenPlacement = {
  readonly id: ShapeId;
  readonly missing: readonly number[];
  readonly vacant: readonly number[];
  readonly usesInvincible: boolean;
};

export type Weights = {
  readonly complete: Readonly<Record<ShapeId, number>>;
  readonly progress: Readonly<Record<ShapeId, number>>;
  readonly usesInvincible: number;
  readonly jamWeight: number;
  readonly jamDamage?: ReadonlyMap<number, number>;
};

/**
 * @example sumByKey([["a", 1], ["b", 2], ["a", 3]]).get("a") // => 4
 */
const sumByKey = <K>(entries: Iterable<readonly [K, number]>): Map<K, number> =>
  [...entries].reduce(
    (sums, [key, amount]) => sums.set(key, (sums.get(key) ?? 0) + amount),
    new Map<K, number>(),
  );

export const DAMAGE_VALUE: Readonly<Record<ShapeId, number>> = {
  triple: 1,
  cube: 2,
  diamond: 2,
  plus: 3,
  line: 3,
  hold: 6,
};

const DAMAGE_REACH = 4;

/**
 * @example damageByKeyOf([{ id: "hold", missing: [3], vacant: [], usesInvincible: false }]).get(3) // => 6
 */
export const damageByKeyOf = (opponentOpens: readonly OpenPlacement[]): Map<number, number> =>
  sumByKey(
    opponentOpens
      .filter(({ missing }) => missing.length <= DAMAGE_REACH)
      .flatMap(({ id, missing, vacant }) =>
        [...missing, ...vacant].map((key): [number, number] => [
          key,
          DAMAGE_VALUE[id] * 0.5 ** (missing.length - 1),
        ]),
      ),
  );

const jamBonusOf = (open: OpenPlacement, { jamWeight, jamDamage }: Weights): number =>
  open.id === "diamond" ? jamWeight * (jamDamage?.get(open.vacant[0] ?? -1) ?? 0) : 0;

export const PROGRESS_REACH = 6;

const SLOTS_PER_DECISION = 2;

const MISSING_MAX = PROGRESS_REACH + SLOTS_PER_DECISION;

const TIE_EPSILON = 1e-9;

export const placementsOf = (side: number): Placement[] =>
  SHAPE_IDS.flatMap((id) =>
    SHAPE_PATTERNS[id].variants.flatMap((variant) =>
      rangeOf(side - variant.height + 1).flatMap((y) =>
        rangeOf(side - variant.width + 1).map((x) => {
          const cells = variant.cells.flatMap((row, dy) =>
            row.map((cell, dx) => ({ cell, key: keyAt(side, { x: x + dx, y: y + dy }) })),
          );
          const keysOf = (kind: string) =>
            cells.filter(({ cell }) => cell === kind).map(({ key }) => key);
          return { id, filled: keysOf("filled"), vacant: keysOf("vacant") };
        }),
      ),
    ),
  );

export const openPlacementsOf = (
  placements: readonly Placement[],
  { owned, free, invincible }: BoardView,
): OpenPlacement[] =>
  placements.flatMap(({ id, filled, vacant }) => {
    const missing = filled.filter((key) => !owned[key]);
    const isAlive =
      filled.every((key) => owned[key] || free[key]) && vacant.every((key) => free[key]);
    const isCounted = filled.some((key) => !invincible.has(key));
    return isAlive && isCounted && missing.length > 0 && missing.length <= MISSING_MAX
      ? [{ id, missing, vacant, usesInvincible: filled.some((key) => invincible.has(key)) }]
      : [];
  });

const countAbsent = (keys: readonly number[], candidate: readonly number[]): number => {
  let absent = 0;
  for (const key of keys) if (!candidate.includes(key)) absent++;
  return absent;
};

const valueOf = (open: OpenPlacement, candidate: readonly number[], weights: Weights): number => {
  if (countAbsent(open.vacant, candidate) < open.vacant.length) return 0;
  const remaining = countAbsent(open.missing, candidate);
  if (remaining === 0) {
    return (
      weights.complete[open.id] +
      (open.usesInvincible ? weights.usesInvincible : 0) +
      jamBonusOf(open, weights)
    );
  }
  return remaining <= PROGRESS_REACH
    ? (weights.progress[open.id] + jamBonusOf(open, weights) * 0.5) * 0.5 ** (remaining - 1)
    : 0;
};

const cellsOf = (open: OpenPlacement): number[] => [...open.missing, ...open.vacant];

const pairKey = (size: number, a: number, b: number): number =>
  a < b ? a * size + b : b * size + a;

const singleGains = (opens: readonly OpenPlacement[], weights: Weights): Map<number, number> =>
  sumByKey(
    opens.flatMap((open) =>
      cellsOf(open).map((key): [number, number] => [
        key,
        valueOf(open, [key], weights) - valueOf(open, [], weights),
      ]),
    ),
  );

const pairInteractions = (
  opens: readonly OpenPlacement[],
  weights: Weights,
  size: number,
): Map<number, number> =>
  sumByKey(
    opens.flatMap((open) => {
      const cells = cellsOf(open);
      const base = valueOf(open, [], weights);
      return cells.flatMap((a, i) =>
        cells
          .slice(i + 1)
          .map((b): [number, number] => [
            pairKey(size, a, b),
            valueOf(open, [a, b], weights) -
              valueOf(open, [a], weights) -
              valueOf(open, [b], weights) +
              base,
          ]),
      );
    }),
  );

const combinationsOf = (keys: readonly number[], size: number): number[][] =>
  size === 0
    ? [[]]
    : keys.flatMap((key, i) =>
        combinationsOf(keys.slice(i + 1), size - 1).map((rest) => [key, ...rest]),
      );

export type ScoredCandidates = {
  readonly best: readonly (readonly number[])[];
  readonly value: number;
};

export const CELLS_PER_DECISION_MAX = SLOTS_PER_DECISION;

export const candidateGainOf = (
  opens: readonly OpenPlacement[],
  weights: Weights,
  cellCount: number,
): ((candidate: readonly number[]) => number) => {
  const singles = singleGains(opens, weights);
  const interactions = pairInteractions(opens, weights, cellCount);
  return (candidate) => {
    const [a, b] = candidate;
    const alone = candidate.reduce((sum, key) => sum + (singles.get(key) ?? 0), 0);
    return a === undefined || b === undefined
      ? alone
      : alone + (interactions.get(pairKey(cellCount, a, b)) ?? 0);
  };
};

export const bestCandidates = (
  opens: readonly OpenPlacement[],
  freeKeys: readonly number[],
  count: number,
  weights: Weights,
  cellCount: number,
): ScoredCandidates => {
  const gainOf = candidateGainOf(opens, weights, cellCount);
  const size = Math.min(count, freeKeys.length, CELLS_PER_DECISION_MAX);
  return combinationsOf(freeKeys, size).reduce<{ best: number[][]; value: number }>(
    (leader, candidate) => {
      const value = gainOf(candidate);
      if (value > leader.value + TIE_EPSILON) return { best: [candidate], value };
      if (value >= leader.value - TIE_EPSILON) leader.best.push(candidate);
      return leader;
    },
    { best: [], value: -Infinity },
  );
};

export const pointsWeights = (
  shapePoints: Scoring["shapePoints"] = DEFAULT_SCORING.shapePoints,
): Weights => ({
  complete: { ...shapePoints },
  progress: Object.fromEntries(SHAPE_IDS.map((id) => [id, 0])) as Record<ShapeId, number>,
  usesInvincible: 0,
  jamWeight: 0,
});
