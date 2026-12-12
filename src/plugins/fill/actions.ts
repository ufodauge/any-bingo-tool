import type { AtomStore, Plugin } from "#/core/plugin/definePlugin.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";
import { updateKeyedRow } from "#/core/state/keyedWrite.ts";
import { cycleAt } from "#/plugins/fill/rows.ts";

export const cycleTile = (
  store: AtomStore,
  plugin: Plugin<KeyedRows>,
  boardIndex: number,
  key: number,
): void => updateKeyedRow(store, plugin, boardIndex, (row, n) => cycleAt(row, key, n));
