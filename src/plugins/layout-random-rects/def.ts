// セクション本体 (tag 2):
//   byte   squareOnly (0=形状・サイズ制限なし, 1=正方形のみ)
//   既定値は 1 (正方形のみ)。既定値のときはセクションごと書かない
import * as vb from "valibot";

import type { PluginDef } from "../../core/plugin/definePlugin.ts";
import type { StateSpec } from "../../core/state/spec.ts";
import { placeRandomRects } from "../../libs/placeRects.ts";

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

const state: StateSpec<RandomRectsOptions> = {
  schema: vb.object({ squareOnly: vb.boolean() }),
  empty: () => emptyOptions,
  encode: ({ squareOnly }, w) => w.byte(squareOnly ? 1 : 0),
  decode: (r) => {
    const v = r.byte("squareOnly");
    if (v > 1) {
      throw new Error(`Invalid squareOnly: ${v}`);
    }
    return { squareOnly: v === 1 };
  },
  scope: "persistent",
};

export const layoutRandomRectsDef: PluginDef<RandomRectsOptions> = {
  id: "layout-random-rects",
  tag: 2,
  label: "可変サイズのマス",
  state,
  layout: {
    id: "layout-random-rects",
    label: "大きさがランダム",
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
