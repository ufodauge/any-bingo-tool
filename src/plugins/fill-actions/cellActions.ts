import { clamp } from "@any-bingo/contract/util/number.ts";

const filterUnpainted = (row: readonly number[], candidates: readonly number[]): number[] =>
  candidates.filter((key) => row[key] === 0);

const pickRandom = (
  candidates: readonly number[],
  count: number,
  random: () => number = Math.random,
): number[] => {
  const pool = [...candidates];
  const pickCount = clamp(Math.floor(count), { min: 0, max: pool.length });
  for (let i = 0; i < pickCount; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, pickCount);
};

export type CellTarget = "self" | "neighbors" | "random";

type TargetParams = {
  target: CellTarget;
  overwrite: boolean;
  key: number;
  row: readonly number[];
  neighbors: readonly number[];
  allKeys: readonly number[];
  color: number;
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
    return allKeys.filter((k) => (overwrite ? (row[k] ?? 0) !== color : (row[k] ?? 0) === 0));
  }
  const base = target === "self" ? [key] : neighbors;
  return overwrite ? [...base] : filterUnpainted(row, base);
};

export const computeTargets = (
  params: TargetParams & { count: number },
  random?: () => number,
): number[] => {
  const candidates = targetCandidates(params);
  return params.target === "random" ? pickRandom(candidates, params.count, random) : candidates;
};
