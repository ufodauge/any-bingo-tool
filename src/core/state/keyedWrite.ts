import type { AtomStore, Plugin } from "#/core/plugin/definePlugin.ts";
import { gameStatusAtom, latticeAtom } from "#/core/state/gameStatus.ts";
import { keyCountOf, keySpaceOf, normalizeKeyedRow, type KeyedRows } from "#/core/state/keyed.ts";

export const clampValue = (value: number, max: number): number => Math.max(0, Math.min(max, value));

export const setAt = (
  row: readonly number[],
  keys: readonly number[],
  value: number,
  max: number,
): number[] => {
  const clamped = clampValue(value, max);
  const targets = new Set(keys);
  return row.map((v, i) => (targets.has(i) ? clamped : v));
};

export const updateKeyedRow = (
  store: AtomStore,
  plugin: Plugin<KeyedRows>,
  boardIndex: number,
  update: (row: readonly number[], colorCount: number) => number[],
): void => {
  const keySpace = keySpaceOf(plugin);
  const { core } = store.get(gameStatusAtom);
  if (boardIndex < 0 || boardIndex >= core.boardCount) {
    return;
  }
  const length = keyCountOf(store.get(latticeAtom), keySpace);
  const rows = store.get(plugin.stateAtom);
  const next = Array.from({ length: core.boardCount }, (_, i) => [
    ...normalizeKeyedRow(rows, i, length),
  ]);
  next[boardIndex] = update(next[boardIndex]!, core.palette.length);
  store.set(plugin.stateAtom, next);
};

export const setKeyedValues = (
  store: AtomStore,
  plugin: Plugin<KeyedRows>,
  boardIndex: number,
  keys: readonly number[],
  value: number,
): void =>
  updateKeyedRow(store, plugin, boardIndex, (row, colorCount) =>
    setAt(row, keys, value, colorCount),
  );
