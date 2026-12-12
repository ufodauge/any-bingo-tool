import { atom } from "jotai";

import { codecPlugins, latticeOf } from "#/app/codecRegistry.ts";
import { codecPluginsAtom } from "#/app/externalPluginAtoms.ts";
import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";
import type { GameStatus } from "#/core/state/status.ts";
import { resetSections } from "#/core/state/transitions.ts";
import type { CellSizeMode } from "#/features/store/schemas.ts";
import { cellSizeModeOf, withCellSizeMode } from "#/plugins/layout-random-rects/cellSizeMode.ts";
import { layoutShapeDef } from "#/plugins/layout-shape/def.ts";
import { fullShape, type ShapeState } from "#/plugins/layout-shape/shape.ts";

export type LayoutMode = CellSizeMode | "shape";

const SHAPE_TAG = layoutShapeDef.tag!;

const layoutModeOf = (status: GameStatus): LayoutMode =>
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

const withLayoutMode = (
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

const withShape = (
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
