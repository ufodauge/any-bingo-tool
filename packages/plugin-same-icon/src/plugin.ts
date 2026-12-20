import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import { booleanInputOf, numberInputOf, type ViewNode } from "@any-bingo/contract/view.ts";
import {
  pickIconCells,
  shownCellCountOf,
  storedCellCountOf,
  type IconCells,
} from "@any-bingo/rule-kit/iconCells.ts";

import { sameIconMessages } from "#/messages.ts";
import {
  isBoardSame,
  sameIconState,
  shownSameIconAt,
  withBoardSame,
  withBoardUnsame,
  type SameIconState,
} from "#/sameIconState.ts";

type SameIconIntent =
  | { readonly kind: "set-cells" }
  | { readonly kind: "toggle-board"; readonly boardIndex: number };

type SameIconShape = {
  readonly state: SameIconState;
  readonly intent: SameIconIntent;
};

type SameIconContext = ContextOf<SameIconShape>;

const SET_CELLS: SameIconIntent = { kind: "set-cells" };

const BOARD_TOGGLES = [
  { boardIndex: 0, icon: "panel-left-close", label: sameIconMessages.enableLeft },
  { boardIndex: 1, icon: "panel-right-close", label: sameIconMessages.enableRight },
] as const;

const tileKeysOf = (ctx: SameIconContext, boardIndex: number): number[] => {
  const board = ctx.read(boardPort).boards[boardIndex];
  return board === undefined ? [] : topologyOf(board).tiles.map(({ key }) => key);
};

const cellCountOf = (ctx: SameIconContext): number =>
  Math.max(
    1,
    ...ctx.read(boardPort).boards.map((_, boardIndex) => tileKeysOf(ctx, boardIndex).length),
  );

const drawFor = (
  ctx: SameIconContext,
  state: SameIconState,
  boardIndex: number,
): IconCells | undefined =>
  pickIconCells({
    iconCount: ctx.read(iconsPort).items.length,
    keys: tileKeysOf(ctx, boardIndex),
    count: state.cells,
    random: ctx.random(boardIndex, state.draws),
  });

const withBoardRedrawn = (
  ctx: SameIconContext,
  state: SameIconState,
  boardIndex: number,
): SameIconState => {
  const picked = drawFor(ctx, state, boardIndex);
  return picked === undefined
    ? withBoardUnsame(state, boardIndex)
    : withBoardSame(state, boardIndex, picked);
};

const settingsOf = (ctx: SameIconContext): readonly ViewNode<SameIconIntent>[] => {
  const cellCount = cellCountOf(ctx);
  return [
    {
      kind: "number",
      icon: "replace",
      label: sameIconMessages.cells,
      value: shownCellCountOf(ctx.state.cells, cellCount),
      min: 1,
      max: cellCount,
      intent: SET_CELLS,
    },
    {
      kind: "group",
      label: sameIconMessages.boards,
      arrangement: "wrap",
      children: BOARD_TOGGLES.map(({ boardIndex, icon, label }): ViewNode<SameIconIntent> => ({
        kind: "toggle",
        icon,
        label,
        pressed: isBoardSame(ctx.state, boardIndex),
        intent: { kind: "toggle-board", boardIndex },
      })),
    },
  ];
};

const toggleBoardOps = (ctx: SameIconContext, boardIndex: number, on: boolean): readonly Op[] => {
  if (!on) return [ctx.setState(withBoardUnsame(ctx.state, boardIndex))];
  const picked = drawFor(ctx, ctx.state, boardIndex);
  return picked === undefined
    ? NO_OPS
    : [ctx.setState(withBoardSame(ctx.state, boardIndex, picked))];
};

const setCellsOps = (ctx: SameIconContext, cells: number): readonly Op[] => {
  const started: SameIconState = {
    ...ctx.state,
    cells: storedCellCountOf(cells, cellCountOf(ctx)),
  };
  return [
    ctx.setState(
      ctx.state.boards.reduce(
        (state, { boardIndex }) => withBoardRedrawn(ctx, state, boardIndex),
        started,
      ),
    ),
  ];
};

export const sameIconPlugin = definePlugin<SameIconShape>({
  id: "same-icon",
  tag: 27,
  label: sameIconMessages.label,
  icon: "replace",
  state: sameIconState,
  layer: "content",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const index = shownSameIconAt(
      ctx.state,
      boardIndex,
      tile.key,
      ctx.read(iconsPort).items.length,
    );
    return index === undefined ? undefined : { content: { kind: "resource", index } };
  },
  views: {
    settings: settingsOf,
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "set-cells": {
        const cells = numberInputOf(input);
        return cells === undefined ? NO_OPS : setCellsOps(ctx, cells);
      }
      case "toggle-board": {
        const on = booleanInputOf(input);
        return on === undefined ? NO_OPS : toggleBoardOps(ctx, intent.boardIndex, on);
      }
    }
  },
});
