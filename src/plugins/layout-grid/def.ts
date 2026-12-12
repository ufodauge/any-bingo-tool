import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { layoutGridMessages } from "#/messages/plugins/layout-grid.ts";

export const layoutGridDef: PluginDef = {
  id: "layout-grid",
  tag: 1,
  label: layoutGridMessages.label,
  layout: {
    id: "layout-grid",
    label: layoutGridMessages.layout,
    seedDependent: false,
    lattice: ({ size }) => ({ width: size, height: size }),
    compute: ({ size }) => ({
      lattice: { width: size, height: size },
      present: new Uint8Array(size * size).fill(1),
      rects: Array.from({ length: size * size }, (_, i) => ({
        x: i % size,
        y: Math.floor(i / size),
        width: 1,
        height: 1,
      })),
      contentSlots: size * size,
    }),
  },
};
