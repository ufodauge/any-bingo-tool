import { useAtomValue } from "jotai";
import { useMemo } from "react";

import type { Plugin } from "../plugin/definePlugin.ts";
import { latticeAtom } from "./gameStatus.ts";
import { keyCountOf, normalizeKeyedRow, type KeyedRows } from "./keyed.ts";

/**
 * ボード boardIndex の行を、いまの格子のキー数に合わせて返す。
 * URL から読んだ行の長さが合わなくても行ごとは捨てず、範囲外のキーを無視して足りない分を 0 にする
 */
export const useKeyedRow = (plugin: Plugin<KeyedRows>, boardIndex: number): readonly number[] => {
  const rows = useAtomValue(plugin.stateAtom);
  const lattice = useAtomValue(latticeAtom);
  const keySpace = plugin.state?.keySpace;
  if (keySpace === undefined) {
    throw new Error(`Plugin "${plugin.id}" has no keyed state`);
  }
  const length = keyCountOf(lattice, keySpace);
  return useMemo(() => normalizeKeyedRow(rows, boardIndex, length), [rows, boardIndex, length]);
};
