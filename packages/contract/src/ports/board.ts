import { bool, enumOf, list, struct, uint, union, sizedBytes, type Infer } from "#/codec/codec.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";
import { buildTopology, type Topology } from "#/topology/topology.ts";

const LATTICE_SIDE_MAX = 9;
const SEED_MAX = Number.MAX_SAFE_INTEGER;

const placementCodec = struct({
  x: uint({ max: LATTICE_SIDE_MAX - 1 }),
  y: uint({ max: LATTICE_SIDE_MAX - 1 }),
  width: uint({ min: 1, max: LATTICE_SIDE_MAX }),
  height: uint({ min: 1, max: LATTICE_SIDE_MAX }),
});

const boardFactsCodec = struct({
  lattice: struct({
    width: uint({ min: 1, max: LATTICE_SIDE_MAX }),
    height: uint({ min: 1, max: LATTICE_SIDE_MAX }),
  }),
  present: sizedBytes({ max: MARK_CELLS_MAX }),
  rects: list(placementCodec, { max: MARK_CELLS_MAX }),
  seed: uint({ max: SEED_MAX }),
});

export const TILE_CONTENTS = ["seeded", "empty"] as const;

export type TileContents = (typeof TILE_CONTENTS)[number];

const boardsQueryCodec = struct({
  size: uint({ min: 1, max: LATTICE_SIDE_MAX }),
  perBoardSeed: bool,
  contents: enumOf(TILE_CONTENTS),
  boards: list(boardFactsCodec, { max: BOARD_COUNT_MAX }),
});

const boardCommandCodec = union({
  reseed: { boardIndex: uint({ max: BOARD_COUNT_MAX - 1 }) },
});

export type BoardFacts = Infer<typeof boardFactsCodec>;

export type BoardsQuery = Infer<typeof boardsQueryCodec>;

export type BoardCommand = Infer<typeof boardCommandCodec>;

export const boardPort = definePort({
  id: "board",
  query: boardsQueryCodec,
  command: boardCommandCodec,
});

const topologies = new WeakMap<BoardFacts, Topology>();

export const topologyOf = (board: BoardFacts): Topology => {
  const cached = topologies.get(board);
  if (cached !== undefined) return cached;
  const built = buildTopology(board.lattice, board.present, board.rects);
  topologies.set(board, built);
  return built;
};

export const hasOnlyUnitTiles = (board: BoardFacts): boolean =>
  board.rects.every(({ width, height }) => width === 1 && height === 1);

export const isUnitCellBoard = (board: BoardFacts): boolean =>
  board.present.every((unit) => unit === 1) && hasOnlyUnitTiles(board);
