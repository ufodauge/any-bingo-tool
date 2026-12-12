import { useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";
import * as vb from "valibot";

import { boardSizeAtom } from "#/core/state/coreAtoms.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";
import { resetByEventAtom } from "#/features/store/reroll.ts";
import { boardSizes, boardSizeSchema } from "#/features/store/schemas.ts";

export const GridSizeSelector = () => {
  const gridSize = useAtomValue(boardSizeAtom);

  const tryUpdateGridSize = useAtomCallback(
    useCallback((_get, set, value: number) => {
      if (vb.safeParse(boardSizeSchema, value).success) {
        set(boardSizeAtom, value);
        set(resetByEventAtom, { kind: "layout" });
        return true;
      }
      return false;
    }, []),
  );

  return (
    <select
      className="select"
      value={gridSize}
      onChange={(e) => {
        const value = parseInt(e.currentTarget.value);
        runInTransaction(() => {
          if (tryUpdateGridSize(value) === false) {
            console.error("Failed to update grid size");
          }
        });
      }}
    >
      {boardSizes.map((v) => (
        <option key={v} value={v}>{`${v} x ${v}`}</option>
      ))}
    </select>
  );
};
