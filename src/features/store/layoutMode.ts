import { atom } from "jotai";

import { codecPlugins, latticeOf } from "../../app/codecRegistry";
import { codecPluginsAtom } from "../../app/externalPluginAtoms";
import { gameStatusAtom } from "../../core/state/gameStatus";
import { runInTransaction } from "../../core/state/queryParams";
import { resetSections } from "../../core/state/transitions";
import type { GameStatus } from "../../core/state/status";
import type { ErasedPlugin } from "../../core/plugin/definePlugin";
import { layoutShapeDef } from "../../plugins/layout-shape/def";
import { cellSizeModeOf, withCellSizeMode } from "../../plugins/layout-random-rects/cellSizeMode";
import type { CellSizeMode } from "./schemas";
import { fullShape, type ShapeState } from "../../plugins/layout-shape/shape";

export type LayoutMode = CellSizeMode | "shape";

const SHAPE_TAG = layoutShapeDef.tag!;

export const layoutModeOf = (status: GameStatus): LayoutMode =>
  status.core.layoutTag === SHAPE_TAG ? "shape" : cellSizeModeOf(status);

const resetLayoutSectionsIfLatticeChanged = (
  prev: GameStatus,
  next: GameStatus,
  plugins: readonly ErasedPlugin[],
): GameStatus => {
  const a = latticeOf(prev);
  const b = latticeOf(next);
  return a.width === b.width && a.height === b.height
    ? next
    : resetSections(next, { kind: "layout" }, plugins);
};

export const withLayoutMode = (
  status: GameStatus,
  mode: LayoutMode,
  plugins: readonly ErasedPlugin[] = codecPlugins,
): GameStatus => {
  const next: GameStatus =
    mode === "shape"
      ? {
          core: { ...status.core, layoutTag: SHAPE_TAG },
          sections: {
            ...status.sections,
            [SHAPE_TAG]: fullShape(status.core.boardSize, status.core.boardSize),
          },
        }
      : withCellSizeMode(status, mode);
  return resetLayoutSectionsIfLatticeChanged(status, next, plugins);
};

export const layoutModeAtom = atom(
  (get) => layoutModeOf(get(gameStatusAtom)),
  (get, set, mode: LayoutMode) => {
    set(gameStatusAtom, withLayoutMode(get(gameStatusAtom), mode, get(codecPluginsAtom)));
  },
);

export const withShape = (
  status: GameStatus,
  shape: ShapeState,
  plugins: readonly ErasedPlugin[] = codecPlugins,
): GameStatus =>
  resetLayoutSectionsIfLatticeChanged(
    status,
    { ...status, sections: { ...status.sections, [SHAPE_TAG]: shape } },
    plugins,
  );

export const setShapeAtom = atom(null, (get, set, shape: ShapeState) => {
  runInTransaction(() =>
    set(gameStatusAtom, withShape(get(gameStatusAtom), shape, get(codecPluginsAtom))),
  );
});
