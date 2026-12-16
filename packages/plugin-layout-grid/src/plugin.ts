import { definePlugin } from "@any-bingo/contract/plugin.ts";
import type { Placement } from "@any-bingo/contract/util/geometry.ts";

import { layoutGridMessages } from "#/messages.ts";

type LayoutGridShape = Record<never, never>;

const unitRectsOf = (size: number): Placement[] =>
  Array.from({ length: size * size }, (_, i) => ({
    x: i % size,
    y: Math.floor(i / size),
    width: 1,
    height: 1,
  }));

export const layoutGridPlugin = definePlugin<LayoutGridShape>({
  id: "layout-grid",
  tag: 1,
  label: layoutGridMessages.label,
  icon: "grid-2x2",
  slot: "layout",
  enabledByDefault: true,
  layout: {
    seedDependent: false,
    lattice: ({ size }) => ({ width: size, height: size }),
    compute: ({ size }) => ({
      lattice: { width: size, height: size },
      present: new Uint8Array(size * size).fill(1),
      rects: unitRectsOf(size),
      contentSlots: size * size,
    }),
  },
});
