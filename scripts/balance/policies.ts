import type { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import type { Scoring } from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { SHAPE_IDS, type ShapeId } from "@any-bingo/plugin-rule-shapes/shapes.ts";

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

type ShapePoints = Scoring["shapePoints"];

const favoring = (
  shapePoints: ShapePoints,
  shape: ShapeId,
  bonus: number,
  progress: number,
  extra: Partial<Weights> = {},
): Weights => ({
  ...pointsWeights(shapePoints),
  complete: shapeTable((id) => shapePoints[id] + (id === shape ? bonus : 0)),
  progress: shapeTable((id) => (id === shape ? progress : 0)),
  ...extra,
});

export const DEFAULT_JAM_WEIGHT = 1;

const lookaheadWeights = (shapePoints: ShapePoints): Weights => ({
  ...pointsWeights(shapePoints),
  progress: shapeTable((id) => shapePoints[id] * 0.2),
});

const weightsOf = (
  id: PolicyId,
  jamWeight: number,
  shapePoints: ShapePoints,
): Weights | undefined => {
  switch (id) {
    case "random":
      return undefined;
    case "greedy":
      return pointsWeights(shapePoints);
    case "hold":
      return favoring(shapePoints, "hold", 10, 1.5, { usesInvincible: 3 });
    case "plus":
      return favoring(shapePoints, "plus", 5, 1);
    case "lookahead":
      return lookaheadWeights(shapePoints);
    case "jam":
      return { ...lookaheadWeights(shapePoints), jamWeight };
    case "hold+jam": {
      const hold = favoring(shapePoints, "hold", 10, 1.5, { usesInvincible: 3 });
      return { ...hold, progress: { ...hold.progress, diamond: 1 }, jamWeight };
    }
  }
};

export const policyOf = (
  id: PolicyId,
  shapePoints: ShapePoints,
  jamWeight = DEFAULT_JAM_WEIGHT,
): Policy => ({
  id,
  weights: weightsOf(id, jamWeight, shapePoints),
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
