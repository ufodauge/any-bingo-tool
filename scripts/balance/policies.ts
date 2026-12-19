import type { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { SHAPE_IDS, SHAPE_POINTS, type ShapeId } from "@any-bingo/plugin-rule-shapes/shapes.ts";

import {
  bestCandidates,
  damageByKeyOf,
  openPlacementsOf,
  pointsWeights,
  type BoardView,
  type Placement,
  type Weights,
} from "#/placements.ts";
import { pickOne } from "#/random.ts";

export const POLICY_IDS = [
  "random",
  "greedy",
  "hold",
  "plus",
  "lookahead",
  "jam",
  "hold+jam",
] as const;

export type PolicyId = (typeof POLICY_IDS)[number];

export type Policy = { readonly id: PolicyId; readonly weights: Weights | undefined };

const shapeTable = (valueOf: (id: ShapeId) => number): Record<ShapeId, number> =>
  Object.fromEntries(SHAPE_IDS.map((id) => [id, valueOf(id)])) as Record<ShapeId, number>;

const favoring = (
  shape: ShapeId,
  bonus: number,
  progress: number,
  extra: Partial<Weights> = {},
): Weights => ({
  ...pointsWeights(),
  complete: shapeTable((id) => SHAPE_POINTS[id] + (id === shape ? bonus : 0)),
  progress: shapeTable((id) => (id === shape ? progress : 0)),
  ...extra,
});

export const DEFAULT_JAM_WEIGHT = 1;

const lookaheadWeights = (): Weights => ({
  ...pointsWeights(),
  progress: shapeTable((id) => SHAPE_POINTS[id] * 0.2),
});

const weightsOf = (id: PolicyId, jamWeight: number): Weights | undefined => {
  switch (id) {
    case "random":
      return undefined;
    case "greedy":
      return pointsWeights();
    case "hold":
      return favoring("hold", 10, 1.5, { usesInvincible: 3 });
    case "plus":
      return favoring("plus", 5, 1);
    case "lookahead":
      return lookaheadWeights();
    case "jam":
      return { ...lookaheadWeights(), jamWeight };
    case "hold+jam": {
      const hold = favoring("hold", 10, 1.5, { usesInvincible: 3 });
      return { ...hold, progress: { ...hold.progress, diamond: 1 }, jamWeight };
    }
  }
};

export const policyOf = (id: PolicyId, jamWeight = DEFAULT_JAM_WEIGHT): Policy => ({
  id,
  weights: weightsOf(id, jamWeight),
});

const freeKeysOf = ({ free }: BoardView): number[] =>
  free.flatMap((isFree, key) => (isFree ? [key] : []));

export const chooseCells = (
  policy: Policy,
  placements: readonly Placement[],
  view: BoardView,
  opponentView: BoardView,
  count: number,
  rng: SplitMix64,
): number[] => {
  const freeKeys = freeKeysOf(view);
  if (policy.weights === undefined) {
    return Array.from({ length: Math.min(count, freeKeys.length) }).reduce<number[]>(
      (chosen) => [
        ...chosen,
        pickOne(
          freeKeys.filter((key) => !chosen.includes(key)),
          rng,
        ),
      ],
      [],
    );
  }
  const weights: Weights =
    policy.weights.jamWeight > 0
      ? {
          ...policy.weights,
          jamDamage: damageByKeyOf(openPlacementsOf(placements, opponentView)),
        }
      : policy.weights;
  const { best } = bestCandidates(
    openPlacementsOf(placements, view),
    freeKeys,
    count,
    weights,
    view.free.length,
  );
  return [...pickOne(best, rng)];
};

export const chooseObstacle = (
  policy: Policy,
  placements: readonly Placement[],
  view: BoardView,
  obstacles: readonly number[],
  rng: SplitMix64,
): number => {
  const { weights } = policy;
  if (weights === undefined) return pickOne(obstacles, rng);
  const scored = obstacles.map((key) => {
    const freed = { ...view, free: view.free.map((isFree, i) => isFree || i === key) };
    const { value } = bestCandidates(
      openPlacementsOf(placements, freed),
      [key],
      1,
      weights,
      freed.free.length,
    );
    return { key, value };
  });
  const top = Math.max(...scored.map(({ value }) => value));
  return pickOne(
    scored.filter(({ value }) => value >= top - 1e-9).map(({ key }) => key),
    rng,
  );
};
