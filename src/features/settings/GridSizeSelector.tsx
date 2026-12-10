import { useAtomValue } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";
import * as vb from "valibot";

import { boardSizeAtom } from "../../core/state/coreAtoms";
import { runInTransaction } from "../../core/state/queryParams";
import { resetByEventAtom } from "../store/reroll";
import { boardSizes, boardSizeSchema } from "../store/schemas";

export const GridSizeSelector = () => {
  const gridSize = useAtomValue(boardSizeAtom);

  const tryUpdateGridSize = useAtomCallback(
    useCallback((_get, set, value: number) => {
      if (vb.safeParse(boardSizeSchema, value).success) {
        set(boardSizeAtom, value);
        // 盤サイズが変わると塗りや得点は意味を失う。scope にもとづいて core が消す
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
