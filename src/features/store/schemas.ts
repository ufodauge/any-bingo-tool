import * as vb from "valibot";

export {
  boardSizeSchema,
  boardSizes,
  isBoardCount,
  type BoardCount,
  type SeedScope,
} from "../../core/state/status";
export { BOARD_COUNT_MAX, COLORS_MAX } from "../../core/state/limits";

const cellSizeModeSchema = vb.fallback(
  vb.union([vb.literal("normal"), vb.literal("random-square"), vb.literal("random")]),
  "normal",
);

export type CellSizeMode = vb.InferOutput<typeof cellSizeModeSchema>;
