import type { KeyedRows } from "@any-bingo/contract/keyed.ts";
import type { BoardFacts } from "@any-bingo/contract/ports/board.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { TileKey } from "@any-bingo/contract/topology/topology.ts";
import { completedLines, keysOfLines, linesOfSquare } from "@any-bingo/rule-kit/board/lines.ts";
import { isTileOwnedBy, teamOfBoard } from "@any-bingo/rule-kit/ownership.ts";

export type BingoFacts = {
  readonly paint: KeyedRows;
  readonly teams: TeamsQuery;
  readonly board: BoardFacts;
  readonly boardIndex: number;
};

export const completedKeysOf = ({ paint, teams, board, boardIndex }: BingoFacts): Set<TileKey> =>
  keysOfLines(
    completedLines(
      linesOfSquare(board.lattice.width),
      isTileOwnedBy(paint, teams, boardIndex, teamOfBoard(boardIndex)),
    ),
  );
