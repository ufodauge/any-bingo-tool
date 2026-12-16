import { boardSizes } from "@any-bingo/engine/status.ts";
import { useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { Grid2x2 } from "lucide-react";
import { useCallback } from "react";

import { registryAtom } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { withBoardSize } from "#/app/statusEdits.ts";
import { IconField } from "#/core/ui/IconField.tsx";
import { Select } from "#/core/ui/Select.tsx";
import { settingsMessages } from "#/messages/settings.ts";

export const GridSizeSelector = () => {
  const gridSize = useAtomValue(gameStatusAtom).core.boardSize;

  const updateGridSize = useAtomCallback(
    useCallback((get, set, value: number) => {
      if (!boardSizes.includes(value)) return;
      set(gameStatusAtom, withBoardSize(get(gameStatusAtom), value, get(registryAtom)));
    }, []),
  );

  return (
    <IconField Icon={Grid2x2} label={settingsMessages.gridSize.label}>
      <Select
        aria-label={settingsMessages.gridSize.label}
        value={gridSize}
        onChange={(e) => updateGridSize(parseInt(e.currentTarget.value))}
      >
        {boardSizes.map((v) => (
          <option key={v} value={v}>
            {settingsMessages.gridSize.option(v)}
          </option>
        ))}
      </Select>
    </IconField>
  );
};
