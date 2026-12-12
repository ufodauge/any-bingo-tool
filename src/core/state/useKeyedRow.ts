import { useAtomValue } from "jotai";
import { useMemo } from "react";

import type { Plugin } from "#/core/plugin/definePlugin.ts";
import { latticeAtom } from "#/core/state/gameStatus.ts";
import { keyCountOf, keySpaceOf, normalizeKeyedRow, type KeyedRows } from "#/core/state/keyed.ts";

export const useKeyedRow = (plugin: Plugin<KeyedRows>, boardIndex: number): readonly number[] => {
  const rows = useAtomValue(plugin.stateAtom);
  const lattice = useAtomValue(latticeAtom);
  const length = keyCountOf(lattice, keySpaceOf(plugin));
  return useMemo(() => normalizeKeyedRow(rows, boardIndex, length), [rows, boardIndex, length]);
};
