import { clamp } from "@any-bingo/contract/util/number.ts";

export type CellTarget = "self" | "neighbors" | "random";

export type TargetParams = {
  readonly target: CellTarget;
  readonly overwrite: boolean;
  readonly key: number;
  readonly row: readonly number[];
  readonly neighbors: readonly number[];
  readonly allKeys: readonly number[];
  readonly color: number;
};

const UNPAINTED = 0;

const unpaintedIn = (row: readonly number[], candidates: readonly number[]): number[] =>
  candidates.filter((key) => (row[key] ?? UNPAINTED) === UNPAINTED);

/**
 * @example pickRandom([4, 5, 6], 2, () => 0) // => [4, 5]
 */
export const pickRandom = (
  candidates: readonly number[],
  count: number,
  random: () => number,
): number[] => {
  const pool = [...candidates];
  const pickCount = clamp(Math.floor(count), { min: 0, max: pool.length });
  for (let i = 0; i < pickCount; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, pickCount);
};

export const targetCandidates = ({
  target,
  overwrite,
  key,
  row,
  neighbors,
  allKeys,
  color,
}: TargetParams): number[] => {
  if (target === "random") {
    return allKeys.filter((k) =>
      overwrite ? (row[k] ?? UNPAINTED) !== color : (row[k] ?? UNPAINTED) === UNPAINTED,
    );
  }
  const base = target === "self" ? [key] : neighbors;
  return overwrite ? [...base] : unpaintedIn(row, base);
};

export const computeTargets = (
  params: TargetParams & { readonly count: number },
  random: () => number,
): number[] => {
  const candidates = targetCandidates(params);
  return params.target === "random" ? pickRandom(candidates, params.count, random) : candidates;
};

/** @example fingerprintOf([0, 2, 1]) // => 4 */
export const fingerprintOf = (row: readonly number[]): number =>
  row.reduce((sum, value, i) => sum + value * (i + 1), 0);
