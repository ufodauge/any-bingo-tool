import { list, struct, uint, utf8, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX, MEMO_BYTES_MAX } from "@any-bingo/contract/limits.ts";
import { resetsBoard, resetsEveryBoard, type SharedStateDecl } from "@any-bingo/contract/state.ts";

import { hasNoteAt, relocateNote } from "#/rows.ts";

const noteCodec = struct({
  key: uint({ max: MARK_CELLS_MAX - 1 }),
  text: utf8({ maxBytes: MEMO_BYTES_MAX }),
});

const memoCodec = list(list(noteCodec, { max: MARK_CELLS_MAX }), {
  max: BOARD_COUNT_MAX,
  omitTrailing: (notes) => notes.length === 0,
});

export type Note = Infer<typeof noteCodec>;

export type NoteRows = Infer<typeof memoCodec>;

export const memoState: SharedStateDecl<NoteRows> = {
  codec: memoCodec,
  lifetime: "round",
  empty: () => [],
  reset: (rows, scope) =>
    resetsEveryBoard(scope) ? [] : rows.map((notes, i) => (resetsBoard(scope, i) ? [] : notes)),
  tileBound: {
    occupies: (rows, { boardIndex, key }) => hasNoteAt(rows, boardIndex, key),
    relocate: (rows, { boardIndex, from, to }) => relocateNote(rows, boardIndex, from, to),
  },
};
