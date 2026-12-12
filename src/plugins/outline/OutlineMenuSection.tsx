import { useAtomValue, useStore } from "jotai";
import { Frame } from "lucide-react";
import type { ReactNode } from "react";

import { CellMenuSection } from "#/core/board/CellMenuSection.tsx";
import type { CellMenuProps, Plugin } from "#/core/plugin/definePlugin.ts";
import { paletteAtom } from "#/core/state/coreAtoms.ts";
import type { KeyedRows } from "#/core/state/keyed.ts";
import { setKeyedValues } from "#/core/state/keyedWrite.ts";
import { useKeyedRow } from "#/core/state/useKeyedRow.ts";
import { outlineMessages } from "#/messages/plugins/outline.ts";
import { OutlineSwatches } from "#/plugins/outline/Swatches.tsx";

type Props = CellMenuProps & { plugin: Plugin<KeyedRows> };

export const OutlineMenuSection = ({ plugin, boardIndex, tile, close }: Props): ReactNode => {
  const store = useStore();
  const palette = useAtomValue(paletteAtom);
  const row = useKeyedRow(plugin, boardIndex);

  return (
    <CellMenuSection label={outlineMessages.section} Icon={Frame}>
      <OutlineSwatches
        value={row[tile.key] ?? 0}
        palette={palette}
        onChange={(value) => {
          setKeyedValues(store, plugin, boardIndex, [tile.key], value);
          close();
        }}
      />
    </CellMenuSection>
  );
};
