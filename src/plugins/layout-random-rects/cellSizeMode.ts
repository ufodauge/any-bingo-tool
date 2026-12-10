import { atom } from "jotai";

import { gameStatusAtom } from "../../core/state/gameStatus";
import type { GameStatus } from "../../core/state/status";
import { layoutGridDef } from "../layout-grid/def";
import { layoutRandomRectsDef, type RandomRectsOptions } from "./def";

export type CellSizeMode = "normal" | "random-square" | "random";

const RANDOM_TAG = layoutRandomRectsDef.tag!;
const GRID_TAG = layoutGridDef.tag!;

export const cellSizeModeOf = ({ core, sections }: GameStatus): CellSizeMode => {
  if (core.layoutTag !== RANDOM_TAG) {
    return "normal";
  }
  const options =
    (sections[RANDOM_TAG] as RandomRectsOptions | undefined) ?? layoutRandomRectsDef.state!.empty();
  return options.squareOnly ? "random-square" : "random";
};

export const withCellSizeMode = (status: GameStatus, mode: CellSizeMode): GameStatus => ({
  core: { ...status.core, layoutTag: mode === "normal" ? GRID_TAG : RANDOM_TAG },
  sections:
    mode === "normal"
      ? status.sections
      : { ...status.sections, [RANDOM_TAG]: { squareOnly: mode === "random-square" } },
});

export const cellSizeModeAtom = atom(
  (get) => cellSizeModeOf(get(gameStatusAtom)),
  (get, set, mode: CellSizeMode) => {
    set(gameStatusAtom, withCellSizeMode(get(gameStatusAtom), mode));
  },
);
