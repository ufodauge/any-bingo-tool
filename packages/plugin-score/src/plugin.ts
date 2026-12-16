import { enumOf } from "@any-bingo/contract/codec/codec.ts";
import { paletteColor, tokenColor, type ColorRef } from "@any-bingo/contract/color.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort, isUnitCellBoard, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { colorCountOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";

import { countColors, type CountMode } from "#/countColors.ts";
import { scoreMessages } from "#/messages.ts";

type ScoreIntent = { readonly kind: "toggle-count-mode" };

const TOGGLE_COUNT_MODE: ScoreIntent = { kind: "toggle-count-mode" };

type ScoreShape = {
  readonly state: CountMode;
  readonly intent: ScoreIntent;
  readonly ports: readonly [typeof tileColorPort];
};

type ScoreContext = ContextOf<ScoreShape>;

export const scoreState: SharedStateDecl<CountMode> = {
  codec: enumOf<CountMode>(["count", "size"]),
  lifetime: "persistent",
  empty: () => "count",
};

const hasNonUnitCell = (ctx: ScoreContext): boolean =>
  ctx.read(boardPort).boards.some((board) => !isUnitCellBoard(board));

const countModeToggle = (mode: CountMode): ViewNode<ScoreIntent> =>
  mode === "size"
    ? {
        kind: "button",
        icon: "weight",
        label: scoreMessages.countByArea,
        intent: TOGGLE_COUNT_MODE,
      }
    : {
        kind: "button",
        icon: "square-plus",
        label: scoreMessages.countByTiles,
        intent: TOGGLE_COUNT_MODE,
      };

const swatchOf = (colorNumber: number): { mark: ColorRef; label: string } =>
  colorNumber === 0
    ? { mark: tokenColor("unpainted"), label: scoreMessages.unpainted }
    : { mark: paletteColor(colorNumber), label: scoreMessages.colorNumber(colorNumber) };

const totalsOf = (ctx: ScoreContext, boardIndex: number): number[] => {
  const board = ctx.read(boardPort).boards[boardIndex];
  if (board === undefined) return [];
  const row = ctx.read(tileColorPort)[boardIndex] ?? [];
  return countColors(topologyOf(board).tiles, row, colorCountOf(ctx.read(teamsPort)), ctx.state);
};

const counterNodesOf = (ctx: ScoreContext, boardIndex: number): readonly ViewNode<ScoreIntent>[] =>
  totalsOf(ctx, boardIndex).map((value, colorNumber) => {
    const { mark, label } = swatchOf(colorNumber);
    return { kind: "counter", label, value, mark };
  });

export const scorePlugin = definePlugin<ScoreShape>({
  id: "score",
  tag: 12,
  label: scoreMessages.label,
  icon: "trophy",
  state: scoreState,
  consumes: [tileColorPort],
  views: {
    boardHeader: (ctx, boardIndex) => [
      ...(hasNonUnitCell(ctx) ? [countModeToggle(ctx.state)] : []),
      {
        kind: "group",
        arrangement: "wrap",
        children: counterNodesOf(ctx, boardIndex),
      },
    ],
  },
  handleIntent: (ctx) => [ctx.setState(ctx.state === "size" ? "count" : "size")],
});
