// セクション本体 (tag 3): 幅と高さ (3..9 を 3 bit ずつ 1 byte)、続けて幅 * 高さ個の 1 bit (1=有効, 0=欠け)
import {
  bitArray,
  bitStruct,
  bitUint,
  refine,
  struct,
  withTail,
} from "@any-bingo/contract/codec/codec.ts";
import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "@any-bingo/contract/limits.ts";

import type { PluginDef } from "#/core/plugin/definePlugin.ts";
import { layoutShapeMessages } from "#/messages/plugins/layout-shape.ts";
import { countPresent, fullShape, type ShapeState } from "#/plugins/layout-shape/shape.ts";

const emptyShape: ShapeState = fullShape(7, 7);

const shapeSize = bitUint({ min: SHAPE_SIZE_MIN, max: SHAPE_SIZE_MAX });

const shapeCodec = refine(
  withTail(bitStruct({ width: shapeSize, height: shapeSize }), ({ width, height }) =>
    struct({ present: bitArray({ width: 1, length: width * height }) }),
  ),
  ({ present }) => countPresent(present) > 0,
  "no unit is present",
);

export const layoutShapeDef: PluginDef<ShapeState> = {
  id: "layout-shape",
  tag: 3,
  label: layoutShapeMessages.label,
  state: { codec: shapeCodec, empty: () => emptyShape, scope: "persistent" },
  layout: {
    id: "layout-shape",
    label: layoutShapeMessages.layout,
    seedDependent: false,
    lattice: ({ options }) => ({ width: options.width, height: options.height }),
    compute: ({ options }) => {
      const { width, height } = options;
      const units = Array.from({ length: width * height }, (_, u) => u);
      const presentUnits = units.filter((u) => options.present[u]);
      const rects = presentUnits.map((u) => ({
        x: u % width,
        y: Math.floor(u / width),
        width: 1,
        height: 1,
      }));
      const present = Uint8Array.from(units, (u) => (options.present[u] ? 1 : 0));
      return { lattice: { width, height }, present, rects, contentSlots: rects.length };
    },
  },
};
