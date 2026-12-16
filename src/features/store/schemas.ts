import * as vb from "valibot";

export {
  boardSizeSchema,
  boardSizes,
  isBoardCount,
  type BoardCount,
  type SeedScope,
} from "#/core/state/status.ts";
export { BOARD_COUNT_MAX, COLORS_MAX } from "@any-bingo/contract/limits.ts";

const cellSizeModeSchema = vb.fallback(
  vb.union([vb.literal("normal"), vb.literal("random-square"), vb.literal("random")]),
  "normal",
);

export type CellSizeMode = vb.InferOutput<typeof cellSizeModeSchema>;
