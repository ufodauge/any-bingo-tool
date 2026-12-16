import { list, uint, union, type Infer } from "#/codec/codec.ts";
import { keyedRowsCodec } from "#/keyed.ts";
import { BOARD_COUNT_MAX, COLORS_MAX, MARK_CELLS_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";

const tileColorCommandCodec = union({
  paint: {
    boardIndex: uint({ max: BOARD_COUNT_MAX - 1 }),
    keys: list(uint({ max: MARK_CELLS_MAX - 1 }), { max: MARK_CELLS_MAX }),
    color: uint({ max: COLORS_MAX }),
  },
});

export type TileColorCommand = Infer<typeof tileColorCommandCodec>;

export const tileColorPort = definePort({
  id: "tile-color",
  query: keyedRowsCodec(COLORS_MAX),
  command: tileColorCommandCodec,
});

export const paintCommand = (
  boardIndex: number,
  keys: readonly number[],
  color: number,
): TileColorCommand => ({ kind: "paint", boardIndex, keys: [...keys], color });
