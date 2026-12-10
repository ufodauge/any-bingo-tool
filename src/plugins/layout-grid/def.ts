import type { PluginDef } from "../../core/plugin/definePlugin.ts";

export const layoutGridDef: PluginDef = {
  id: "layout-grid",
  tag: 1,
  label: "通常のマス配置",
  layout: {
    id: "layout-grid",
    label: "通常",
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
