import { bool, struct } from "@any-bingo/contract/codec/codec.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { placeRandomRects } from "#/core/util/squarePacking.ts";
import { layoutRandomRectsMessages } from "#/messages/plugins/layout-random-rects.ts";

export type RandomRectsOptions = { squareOnly: boolean };

type Rect = { x: number; y: number; width: number; height: number };

const emptyOptions: RandomRectsOptions = { squareOnly: true };

const unitIdsOf = ({ x, y, width, height }: Rect, latticeWidth: number): number[] =>
  Array.from(
    { length: width * height },
    (_, i) => x + (i % width) + (y + Math.floor(i / width)) * latticeWidth,
  );

const presentMaskOf = (rects: readonly Rect[], size: number): Uint8Array => {
  const covered = new Set(rects.flatMap((rect) => unitIdsOf(rect, size)));
  return Uint8Array.from({ length: size * size }, (_, u) => (covered.has(u) ? 1 : 0));
};

export const layoutRandomRectsDef: PluginDef<RandomRectsOptions> = {
  id: "layout-random-rects",
  tag: 2,
  label: layoutRandomRectsMessages.label,
  state: {
    codec: struct({ squareOnly: bool }),
    empty: () => emptyOptions,
    scope: "persistent",
  },
  layout: {
    id: "layout-random-rects",
    label: layoutRandomRectsMessages.layout,
    seedDependent: true,
    lattice: ({ size }) => ({ width: size, height: size }),
    compute: ({ options, size, rng }) => {
      const rects = placeRandomRects(size, options.squareOnly, rng);
      return {
        lattice: { width: size, height: size },
        present: presentMaskOf(rects, size),
        rects,
        contentSlots: size * size,
      };
    },
  },
};
