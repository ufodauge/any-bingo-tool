import { bool, struct } from "@any-bingo/contract/codec/codec.ts";
import { definePlugin } from "@any-bingo/contract/plugin.ts";
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";
import type { Placement } from "@any-bingo/contract/util/geometry.ts";

import { layoutRandomRectsMessages } from "#/messages.ts";
import { placeRandomRects } from "#/packing.ts";

export type RandomRectsOptions = { squareOnly: boolean };

type LayoutRandomRectsShape = { readonly state: RandomRectsOptions };

const DEFAULT_OPTIONS: RandomRectsOptions = { squareOnly: true };

export const randomRectsState: SharedStateDecl<RandomRectsOptions> = {
  codec: struct({ squareOnly: bool }),
  lifetime: "persistent",
  empty: () => DEFAULT_OPTIONS,
};

const unitIdsOf = ({ x, y, width, height }: Placement, latticeWidth: number): number[] =>
  Array.from(
    { length: width * height },
    (_, i) => x + (i % width) + (y + Math.floor(i / width)) * latticeWidth,
  );

const presentMaskOf = (rects: readonly Placement[], size: number): Uint8Array => {
  const covered = new Set(rects.flatMap((rect) => unitIdsOf(rect, size)));
  return Uint8Array.from({ length: size * size }, (_, u) => (covered.has(u) ? 1 : 0));
};

export const layoutRandomRectsPlugin = definePlugin<LayoutRandomRectsShape>({
  id: "layout-random-rects",
  tag: 2,
  label: layoutRandomRectsMessages.label,
  icon: "dices",
  slot: "layout",
  state: randomRectsState,
  layout: {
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
});
