import type { ShapeState } from "@any-bingo/plugin-layout-shape/shape.ts";
import { atom } from "jotai";

import { registryAtom } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { layoutModeOf, withLayoutMode, withShape, type LayoutMode } from "#/app/statusEdits.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";

export const layoutModeAtom = atom(
  (get) => layoutModeOf(get(gameStatusAtom), get(registryAtom)),
  (get, set, mode: LayoutMode) => {
    set(gameStatusAtom, withLayoutMode(get(gameStatusAtom), mode, get(registryAtom)));
  },
);

export const setShapeAtom = atom(null, (get, set, shape: ShapeState) => {
  runInTransaction(() =>
    set(gameStatusAtom, withShape(get(gameStatusAtom), shape, get(registryAtom))),
  );
});
