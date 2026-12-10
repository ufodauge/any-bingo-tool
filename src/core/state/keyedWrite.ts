// タイル・辺に付く状態 (defineKeyedState) の行を書き換える共通の書き込み。
// 塗り・縁どり・壁が同じ手順 (全ボードの行を格子の長さにそろえ、1 回の書き込みで差し替える) を使う。
// ツール・メニューのイベントハンドラは React の外なので、store を直接読み書きする
import type { AtomStore, Plugin } from "../plugin/definePlugin.ts";
import { gameStatusAtom, latticeAtom } from "./gameStatus.ts";
import { keyCountOf, normalizeKeyedRow, type KeyedRows } from "./keyed.ts";

/** 値を 0..max に収める */
export const clampValue = (value: number, max: number): number => Math.max(0, Math.min(max, value));

/** keys のキーだけを value (0..max に丸める) にした新しい行を返す */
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

/**
 * ボード boardIndex の行を update で書き換える (update にはパレットの色数を渡す)。
 * 全ボードを正しい長さにそろえて書く: 読み込んだ行の長さが格子と合わなくても行ごとは捨てないため
 */
export const updateKeyedRow = (
  store: AtomStore,
  plugin: Plugin<KeyedRows>,
  boardIndex: number,
  update: (row: readonly number[], colorCount: number) => number[],
): void => {
  const keySpace = plugin.state?.keySpace;
  if (keySpace === undefined) {
    throw new Error(`Plugin "${plugin.id}" has no keyed state`);
  }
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

/** 複数のキーを 1 回の書き込みで同じ値にする (値は 0..色数に丸める) */
export const setKeyedValues = (
  store: AtomStore,
  plugin: Plugin<KeyedRows>,
  boardIndex: number,
  keys: readonly number[],
  value: number,
): void => updateKeyedRow(store, plugin, boardIndex, (row, n) => setAt(row, keys, value, n));
