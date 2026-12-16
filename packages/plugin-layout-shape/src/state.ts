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
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";

import { countPresent, fullShape, type ShapeState } from "#/shape.ts";

const DEFAULT_SHAPE: ShapeState = fullShape(7, 7);

const shapeSize = bitUint({ min: SHAPE_SIZE_MIN, max: SHAPE_SIZE_MAX });

export const shapeCodec = refine(
  withTail(bitStruct({ width: shapeSize, height: shapeSize }), ({ width, height }) =>
    struct({ present: bitArray({ width: 1, length: width * height }) }),
  ),
  ({ present }) => countPresent(present) > 0,
  "no unit is present",
);

export const shapeState: SharedStateDecl<ShapeState> = {
  codec: shapeCodec,
  lifetime: "persistent",
  empty: () => DEFAULT_SHAPE,
};
