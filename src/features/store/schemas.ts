import * as vb from "valibot";

export {
  boardCountSchema,
  boardSizeSchema,
  boardSizes,
  isBoardCount,
  type BoardCount,
  type BoardSize,
  type SeedScope,
} from "../../core/state/status";
export { BOARD_COUNT_MAX, COLORS_MAX } from "../../core/state/limits";

export const cellSizeModeSchema = vb.fallback(
  vb.union([vb.literal("normal"), vb.literal("random-square"), vb.literal("random")]),
  "normal",
);

export type CellSizeMode = vb.InferOutput<typeof cellSizeModeSchema>;
