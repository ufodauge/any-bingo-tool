import { paletteColorOrNone } from "@any-bingo/contract/color.ts";
import {
  keyCountOf,
  keyedRowsState,
  valueAt,
  withKeyedValues,
  type KeyedRows,
} from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { colorCountOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";
import { numberInputOf } from "@any-bingo/contract/view.ts";

import { outlineMessages } from "#/messages.ts";
import { outlineLocal, type OutlineLocal } from "#/paintColor.ts";
import { outlineSwatches } from "#/swatches.ts";

type OutlineIntent =
  | { readonly kind: "choose-paint-color" }
  | { readonly kind: "outline-tile"; readonly boardIndex: number; readonly key: number };

const CHOOSE_PAINT_COLOR: OutlineIntent = { kind: "choose-paint-color" };

type OutlineShape = {
  readonly state: KeyedRows;
  readonly local: OutlineLocal;
  readonly intent: OutlineIntent;
};

type OutlineContext = ContextOf<OutlineShape>;

export const outlineState = keyedRowsState({
  keySpace: "tile",
  lifetime: "tiles",
  valueMax: COLORS_MAX,
  holdsPaletteNumbers: true,
  movesWithTile: true,
});

const outlineTileOp = (
  ctx: OutlineContext,
  { boardIndex, key }: { readonly boardIndex: number; readonly key: number },
  color: number,
): Op => {
  const boards = ctx.read(boardPort);
  const colorCount = colorCountOf(ctx.read(teamsPort));
  return ctx.setState(
    withKeyedValues(
      ctx.state,
      { boardIndex, keys: [key], value: clamp(color, { min: 0, max: colorCount }) },
      {
        boardCount: boards.boards.length,
        keyCount: keyCountOf({ width: boards.size, height: boards.size }, "tile"),
      },
    ),
  );
};

const outlineWithChosenColor = (ctx: OutlineContext, target: Target): readonly Op[] =>
  target.kind === "tile" ? [outlineTileOp(ctx, target, ctx.local.paintColor)] : NO_OPS;

export const outlinePlugin = definePlugin<OutlineShape>({
  id: "outline",
  tag: 20,
  label: outlineMessages.label,
  icon: "square-dashed",
  state: outlineState,
  local: outlineLocal,
  layer: "mark",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const value = valueAt(ctx.state, boardIndex, tile.key);
    const withinPalette = value <= colorCountOf(ctx.read(teamsPort));
    const ring = withinPalette ? paletteColorOrNone(value) : undefined;
    return ring === undefined ? undefined : { ring };
  },
  tools: [
    {
      id: "paint",
      label: outlineMessages.paintTool,
      icon: "square",
      listensTo: ["tile"],
      options: (ctx) => [
        outlineSwatches(
          colorCountOf(ctx.read(teamsPort)),
          ctx.local.paintColor,
          CHOOSE_PAINT_COLOR,
        ),
      ],
      press: (ctx, target) => ({ ops: outlineWithChosenColor(ctx, target), memo: undefined }),
      enter: (ctx, target) => ({ ops: outlineWithChosenColor(ctx, target), memo: undefined }),
    },
  ],
  views: {
    cellMenu: (ctx, { boardIndex, tile }) => ({
      label: outlineMessages.section,
      icon: "frame",
      children: [
        outlineSwatches(
          colorCountOf(ctx.read(teamsPort)),
          valueAt(ctx.state, boardIndex, tile.key),
          { kind: "outline-tile", boardIndex, key: tile.key },
          true,
        ),
      ],
    }),
  },
  handleIntent: (ctx, intent, input) => {
    const color = numberInputOf(input);
    if (color === undefined) return NO_OPS;
    switch (intent.kind) {
      case "choose-paint-color":
        return [ctx.setLocal({ paintColor: color })];
      case "outline-tile":
        return [outlineTileOp(ctx, intent, color)];
    }
  },
});
