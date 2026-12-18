import { MEMO_BYTES_MAX } from "@any-bingo/contract/limits.ts";
import { truncateUtf8 } from "@any-bingo/contract/util/text.ts";

import type { Note, NoteRows } from "#/state.ts";

export const noteAt = (rows: NoteRows, boardIndex: number, key: number): string =>
  rows[boardIndex]?.find((note) => note.key === key)?.text ?? "";

export const hasNoteAt = (rows: NoteRows, boardIndex: number, key: number): boolean =>
  noteAt(rows, boardIndex, key) !== "";

const withBoardNotes = (rows: NoteRows, boardIndex: number, notes: readonly Note[]): NoteRows =>
  Array.from({ length: Math.max(rows.length, boardIndex + 1) }, (_, i) =>
    i === boardIndex ? [...notes] : (rows[i] ?? []),
  );

/**
 * @example writeNote([], 0, 3, "a\nb") // => [[{ key: 3, text: "a\nb" }]]
 * @example writeNote([[{ key: 3, text: "a" }]], 0, 3, "") // => [[]]
 */
export const writeNote = (
  rows: NoteRows,
  boardIndex: number,
  key: number,
  text: string,
): NoteRows => {
  const next = truncateUtf8(text, MEMO_BYTES_MAX);
  if (noteAt(rows, boardIndex, key) === next) return rows;
  const others = (rows[boardIndex] ?? []).filter((note) => note.key !== key);
  return withBoardNotes(
    rows,
    boardIndex,
    next === "" ? others : [...others, { key, text: next }].toSorted((a, b) => a.key - b.key),
  );
};

export const relocateNote = (
  rows: NoteRows,
  boardIndex: number,
  from: number,
  to: number,
): NoteRows =>
  hasNoteAt(rows, boardIndex, from)
    ? withBoardNotes(
        rows,
        boardIndex,
        (rows[boardIndex] ?? [])
          .map((note) => (note.key === from ? { ...note, key: to } : note))
          .toSorted((a, b) => a.key - b.key),
      )
    : rows;
