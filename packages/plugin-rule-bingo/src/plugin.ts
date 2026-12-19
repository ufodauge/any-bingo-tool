import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";

import { bingoHandout } from "#/handout.ts";
import { completedKeysOf } from "#/lines.ts";
import { bingoMessages } from "#/messages.ts";

type BingoShape = {
  readonly ports: readonly [typeof tileColorPort];
};

type BingoContext = ContextOf<BingoShape>;

const completedKeysOnBoard = (ctx: BingoContext, boardIndex: number) => {
  const board = ctx.read(boardPort).boards[boardIndex];
  return board === undefined
    ? new Set<number>()
    : completedKeysOf({
        paint: ctx.read(tileColorPort),
        teams: ctx.read(teamsPort),
        board,
        boardIndex,
      });
};

export const bingoPlugin = definePlugin<BingoShape>({
  id: "rule-bingo",
  tag: 30,
  label: bingoMessages.label,
  icon: "grid-3x3",
  slot: "rule",
  conditions: [
    { kind: "board-count", equals: 2 },
    { kind: "unit-cells" },
    { kind: "team-count", equals: 2 },
  ],
  allows: ["fill-actions", "conceal", "tile-move"],
  consumes: [tileColorPort],
  layer: "mark",
  decorateTile: (ctx, { boardIndex, tile }) =>
    completedKeysOnBoard(ctx, boardIndex).has(tile.key) ? { marks: ["highlight"] } : undefined,
  views: {
    handout: (ctx) =>
      bingoHandout({
        label: bingoMessages.label,
        size: ctx.read(boardPort).size,
        teams: ctx.read(teamsPort),
      }),
  },
});
