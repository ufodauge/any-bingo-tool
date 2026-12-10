import { useAtomValue, useStore } from "jotai";
import type { ReactNode } from "react";

import type { CellMenuProps, Plugin } from "../../core/plugin/definePlugin";
import { paletteAtom } from "../../core/state/coreAtoms";
import type { KeyedRows } from "../../core/state/keyed";
import { setKeyedValues } from "../../core/state/keyedWrite";
import { useKeyedRow } from "../../core/state/useKeyedRow";
import { OutlineSwatches } from "./Swatches";

type Props = CellMenuProps & { plugin: Plugin<KeyedRows> };

/** ⋯ メニューの「縁どり」: このマスの縁どりの色を選ぶ (選んだらメニューを閉じる) */
export const OutlineMenuSection = ({ plugin, boardIndex, tile, close }: Props): ReactNode => {
  const store = useStore();
  const palette = useAtomValue(paletteAtom);
  const row = useKeyedRow(plugin, boardIndex);

  return (
    <div className="grid gap-2">
      <h3 className="text-sm font-bold">縁どり</h3>
      <OutlineSwatches
        value={row[tile.key] ?? 0}
        palette={palette}
        onChange={(value) => {
          setKeyedValues(store, plugin, boardIndex, [tile.key], value);
          close();
        }}
      />
    </div>
  );
};
