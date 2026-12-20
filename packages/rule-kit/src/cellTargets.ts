import type { LocalStateDecl } from "@any-bingo/contract/state.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";
import { numberInputOf, type InputValue } from "@any-bingo/contract/view.ts";

export type CellTarget = "self" | "neighbors" | "random";

export const CELL_TARGETS: readonly CellTarget[] = ["self", "neighbors", "random"];

export const COUNT_MIN = 1;

export type CellTargetPrefs = {
  readonly target: CellTarget;
  readonly overwrite: boolean;
  readonly count: number;
};

export const EMPTY_CELL_TARGET_PREFS: CellTargetPrefs = {
  target: "self",
  overwrite: false,
  count: COUNT_MIN,
};

export type TargetParams = {
  readonly target: CellTarget;
  readonly overwrite: boolean;
  readonly key: number;
  readonly row: readonly number[];
  readonly empty: number;
  readonly value: number;
  readonly neighbors: readonly number[];
  readonly allKeys: readonly number[];
};

const isCellTarget = (value: unknown): value is CellTarget =>
  CELL_TARGETS.some((target) => target === value);

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= COUNT_MIN;

/**
 * @example cellTargetPrefsOf({ target: "random", overwrite: true, count: 3 }) // => { target: "random", overwrite: true, count: 3 }
 * @example cellTargetPrefsOf({ target: "x" }) // => undefined
 */
export const cellTargetPrefsOf = (json: unknown): CellTargetPrefs | undefined => {
  const { target, overwrite, count } =
    typeof json === "object" && json !== null
      ? (json as Partial<Record<keyof CellTargetPrefs, unknown>>)
      : {};
  return isCellTarget(target) && typeof overwrite === "boolean" && isCount(count)
    ? { target, overwrite, count }
    : undefined;
};

export const cellTargetPrefsLocal: LocalStateDecl<CellTargetPrefs> = {
  persistence: "session",
  empty: () => EMPTY_CELL_TARGET_PREFS,
  accept: cellTargetPrefsOf,
};

/**
 * @example countFromInput({ kind: "number", value: 4.7 }) // => 4
 * @example countFromInput({ kind: "number", value: -2 }) // => 1
 * @example countFromInput({ kind: "none" }) // => 1
 */
export const countFromInput = (input: InputValue): number =>
  Math.max(COUNT_MIN, Math.trunc(numberInputOf(input) ?? COUNT_MIN));

/**
 * @example countRangeOf(20, 9) // => { value: 9, min: 1, max: 9 }
 * @example countRangeOf(3, 0) // => { value: 1, min: 1, max: 1 }
 */
export const countRangeOf = (
  chosen: number,
  candidateCount: number,
): { readonly value: number; readonly min: number; readonly max: number } => {
  const max = Math.max(candidateCount, COUNT_MIN);
  return { value: clamp(chosen, { min: COUNT_MIN, max }), min: COUNT_MIN, max };
};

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

const valueAtKey = (row: readonly number[], key: number, empty: number): number =>
  row[key] ?? empty;

export const targetCandidates = ({
  target,
  overwrite,
  key,
  row,
  empty,
  value,
  neighbors,
  allKeys,
}: TargetParams): number[] => {
  const isEmpty = (k: number): boolean => valueAtKey(row, k, empty) === empty;
  if (target === "random") {
    return allKeys.filter((k) => (overwrite ? valueAtKey(row, k, empty) !== value : isEmpty(k)));
  }
  const base = target === "self" ? [key] : neighbors;
  return overwrite ? [...base] : base.filter(isEmpty);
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
