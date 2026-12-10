// ツール・メニューから塗りを書き換える。書き込みの手順は core の共通ヘルパを使う
import type { AtomStore, Plugin } from "../../core/plugin/definePlugin";
import type { KeyedRows } from "../../core/state/keyed";
import { updateKeyedRow } from "../../core/state/keyedWrite";
import { cycleAt } from "./rows";

/** クリックでの色送り */
export const cycleTile = (
  store: AtomStore,
  plugin: Plugin<KeyedRows>,
  boardIndex: number,
  key: number,
): void => updateKeyedRow(store, plugin, boardIndex, (row, n) => cycleAt(row, key, n));
