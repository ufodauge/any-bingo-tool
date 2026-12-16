import { list, struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX, TEAM_COUNT_MAX } from "@any-bingo/contract/limits.ts";

const ROUNDS_MAX = 1023;
const STAGES_MAX = 15;

const draftEntryCodec = struct({
  team: uint({ min: 1, max: TEAM_COUNT_MAX }),
  boardIndex: uint({ max: BOARD_COUNT_MAX - 1 }),
  key: uint({ max: MARK_CELLS_MAX - 1 }),
});

export const turnStateCodec = struct({
  completedRounds: uint({ max: ROUNDS_MAX }),
  stage: uint({ max: STAGES_MAX }),
  winner: uint({ max: TEAM_COUNT_MAX }),
  draft: list(draftEntryCodec, { max: MARK_CELLS_MAX }),
});

export type TurnState = Infer<typeof turnStateCodec>;

export type DraftEntry = TurnState["draft"][number];

export const NO_WINNER = 0;

export const emptyTurnState = (): TurnState => ({
  completedRounds: 0,
  stage: 0,
  winner: NO_WINNER,
  draft: [],
});
