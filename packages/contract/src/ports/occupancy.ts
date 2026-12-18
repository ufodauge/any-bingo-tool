import { list, sizedBytes, struct, type Infer } from "#/codec/codec.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";

const occupancyQueryCodec = struct({
  boards: list(sizedBytes({ max: MARK_CELLS_MAX }), { max: BOARD_COUNT_MAX }),
});

export type OccupancyQuery = Infer<typeof occupancyQueryCodec>;

export const occupancyPort = definePort({ id: "occupancy", query: occupancyQueryCodec });

export const isTileOccupied = (
  occupancy: OccupancyQuery,
  boardIndex: number,
  key: number,
): boolean => occupancy.boards[boardIndex]?.[key] === 1;
