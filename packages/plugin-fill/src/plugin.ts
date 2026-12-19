import { paletteColorOrNone } from "@any-bingo/contract/color.ts";
import {
  keyCountOf,
  keyedRowsState,
  valueAt,
  withKeyedValues,
  type KeyedRows,
} from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, provide, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { colorCountOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { paintCommand, tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";
import { numberInputOf } from "@any-bingo/contract/view.ts";

import { nextColorInCycle } from "#/cycle.ts";
import { fillMessages } from "#/messages.ts";
import { fillLocal, type FillLocal } from "#/paintColor.ts";
import { swatchLabelsOf, unpaintedAndPalette } from "#/swatches.ts";

type FillIntent = { readonly kind: "choose-paint-color" };

const CHOOSE_PAINT_COLOR: FillIntent = { kind: "choose-paint-color" };

type FillShape = {
  readonly state: KeyedRows;
  readonly local: FillLocal;
  readonly intent: FillIntent;
  readonly ports: readonly [typeof tileColorPort];
};

type FillContext = ContextOf<FillShape>;

const tileTargetOf = (target: Target) => (target.kind === "tile" ? target : undefined);

const paintWithChosenColor = (ctx: FillContext, target: Target) => {
  const tile = tileTargetOf(target);
  return tile === undefined
    ? NO_OPS
    : [ctx.command(tileColorPort, paintCommand(tile.boardIndex, [tile.key], ctx.local.paintColor))];
};

export const fillState = keyedRowsState({
  keySpace: "tile",
  lifetime: "round",
  valueMax: COLORS_MAX,
  holdsPaletteNumbers: true,
  movesWithTile: true,
});

export const fillPlugin = definePlugin<FillShape>({
  id: "fill",
  tag: 10,
  label: fillMessages.label,
  icon: "paint-bucket",
  enabledByDefault: true,
  state: fillState,
  local: fillLocal,
  consumes: [tileColorPort],
  provides: [
    provide({
      port: tileColorPort,
      query: (rows) => rows,
      apply: (rows, command, { boards, teams }) =>
        withKeyedValues(
          rows,
          {
            boardIndex: command.boardIndex,
            keys: command.keys,
            value: clamp(command.color, { min: 0, max: colorCountOf(teams) }),
          },
          {
            boardCount: boards.boards.length,
            keyCount: keyCountOf({ width: boards.size, height: boards.size }, "tile"),
          },
        ),
    }),
  ],
  layer: "paint",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const background = paletteColorOrNone(valueAt(ctx.state, boardIndex, tile.key));
    return background === undefined ? undefined : { background };
  },
  tools: [
    {
      id: "cycle",
      label: fillMessages.cycleTool,
      icon: "mouse-pointer-click",
      primary: true,
      listensTo: ["tile"],
      click: (ctx, target) => {
        const tile = tileTargetOf(target);
        if (tile === undefined) return NO_OPS;
        const next = nextColorInCycle(
          valueAt(ctx.state, tile.boardIndex, tile.key),
          colorCountOf(ctx.read(teamsPort)),
        );
        return [ctx.command(tileColorPort, paintCommand(tile.boardIndex, [tile.key], next))];
      },
    },
    {
      id: "paint",
      label: fillMessages.paintTool,
      icon: "paint-roller",
      listensTo: ["tile"],
      options: (ctx) => {
        const colorCount = colorCountOf(ctx.read(teamsPort));
        return [
          {
            kind: "swatches",
            label: fillMessages.paintColor,
            colors: unpaintedAndPalette(colorCount),
            itemLabels: swatchLabelsOf(colorCount),
            itemTooltips: false,
            shape: "fill",
            selected: ctx.local.paintColor,
            intent: CHOOSE_PAINT_COLOR,
          },
        ];
      },
      press: (ctx, target) => ({ ops: paintWithChosenColor(ctx, target), memo: undefined }),
      enter: (ctx, target) => ({ ops: paintWithChosenColor(ctx, target), memo: undefined }),
    },
  ],
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "choose-paint-color": {
        const paintColor = numberInputOf(input);
        return paintColor === undefined ? NO_OPS : [ctx.setLocal({ paintColor })];
      }
    }
  },
});
