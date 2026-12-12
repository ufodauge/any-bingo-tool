import type { AtomStore, Plugin } from "#/core/plugin/definePlugin.ts";
import { setPresent, type ShapeState } from "#/plugins/layout-shape/shape.ts";

let valueBeingDragged: 0 | 1 = 0;

export const editUnit = (
  store: AtomStore,
  plugin: Plugin<ShapeState>,
  u: number,
  kind: "down" | "drag-enter",
): void => {
  const state = store.get(plugin.stateAtom);
  if (kind === "down") {
    valueBeingDragged = state.present[u] ? 0 : 1;
  }
  const next = setPresent(state, u, valueBeingDragged);
  if (next !== state) {
    store.set(plugin.stateAtom, next);
  }
};
