import assert from "node:assert";

import { DEFAULT_SCORING } from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { findShapes } from "@any-bingo/plugin-rule-shapes/shapes.ts";

import {
  candidateGainOf,
  openPlacementsOf,
  placementsOf,
  pointsWeights,
  type BoardView,
} from "#/placements.ts";
import { chance, pickOne, rangeOf, streamOf } from "#/random.ts";
import { sumOf } from "#/stats.ts";

const SIDE = 7;

const SAMPLES = 30000;

const FILL_RATE = 0.5;

const OBSTACLE_RATE = 0.05;

const pointsOf = (view: BoardView, obstacles: ReadonlySet<number>, colors: readonly number[]) =>
  sumOf(
    findShapes(
      { side: SIDE, colors, obstacles, invincible: view.invincible },
      (color) => color === 1,
    ).map(({ id }) => DEFAULT_SCORING.shapePoints[id]),
  );

const placements = placementsOf(SIDE);

const weights = pointsWeights();

const checkSample = (sample: number): number | undefined => {
  const rng = streamOf(7, sample);
  const colors = rangeOf(SIDE * SIDE).map(() => (chance(rng, FILL_RATE) ? 1 : 0));
  const obstacles = new Set(
    rangeOf(SIDE * SIDE).filter((key) => colors[key] === 0 && chance(rng, OBSTACLE_RATE)),
  );
  const invincible = new Set(
    rangeOf(SIDE * SIDE).filter((key) => colors[key] === 1 && chance(rng, 0.1)),
  );
  const view: BoardView = {
    owned: colors.map((color) => color === 1),
    free: colors.map((color, key) => color === 0 && !obstacles.has(key)),
    invincible,
  };
  const before = pointsOf(view, obstacles, colors);
  if (before > 0) return undefined;
  const freeKeys = rangeOf(SIDE * SIDE).filter((key) => view.free[key]);
  const candidate = [pickOne(freeKeys, rng), pickOne(freeKeys, rng)];
  if (candidate[0] === candidate[1]) return undefined;
  const placed = colors.map((color, key) => (candidate.includes(key) ? 1 : color));
  const expected = pointsOf(view, obstacles, placed) - before;
  const gain = candidateGainOf(openPlacementsOf(placements, view), weights, SIDE * SIDE)(candidate);
  assert.strictEqual(gain, expected, `sample ${sample}`);
  return expected;
};

const gains = rangeOf(SAMPLES).flatMap((sample) => checkSample(sample) ?? []);
console.log(
  `${gains.length} 件 (うち得点あり ${gains.filter((gain) => gain > 0).length} 件) で、置き方の得点の見積もりが findShapes と一致`,
);
