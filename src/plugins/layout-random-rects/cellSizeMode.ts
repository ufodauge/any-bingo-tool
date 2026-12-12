import type { GameStatus } from "#/core/state/status.ts";
import { layoutGridDef } from "#/plugins/layout-grid/def.ts";
import {
  layoutRandomRectsDef,
  type RandomRectsOptions,
} from "#/plugins/layout-random-rects/def.ts";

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
