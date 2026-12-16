import { paletteColor, paletteColorOrNone } from "@any-bingo/contract/color.ts";
import type { IconName } from "@any-bingo/contract/icon.ts";
import {
  keyCountOf,
  keyedRowsState,
  rowOf,
  valueAt,
  withKeyedValues,
  type KeyedRows,
} from "@any-bingo/contract/keyed.ts";
import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { colorCountOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { EdgeId, Side } from "@any-bingo/contract/topology/topology.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";
import { numberInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { wallsMessages } from "#/messages.ts";
import { wallsLocal, type WallsLocal } from "#/paintColor.ts";
import { isSideOn, menuColor, sideEdges, toggledSideValue } from "#/sides.ts";
import { wallSwatches } from "#/swatches.ts";

type WallsIntent =
  | { readonly kind: "choose-paint-color" }
  | {
      readonly kind: "toggle-side";
      readonly boardIndex: number;
      readonly key: number;
      readonly side: Side;
    };

const CHOOSE_PAINT_COLOR: WallsIntent = { kind: "choose-paint-color" };

type WallsShape = {
  readonly state: KeyedRows;
  readonly local: WallsLocal;
  readonly intent: WallsIntent;
  readonly memo: number;
};

type WallsContext = ContextOf<WallsShape>;

export const wallsState = keyedRowsState({
  keySpace: "edge",
  lifetime: "lattice",
  valueMax: COLORS_MAX,
  holdsPaletteNumbers: true,
});

const SIDE_ARROW: Record<Side, IconName> = {
  top: "arrow-up",
  right: "arrow-right",
  bottom: "arrow-down",
  left: "arrow-left",
};

const writeEdges = (
  ctx: WallsContext,
  boardIndex: number,
  edges: readonly EdgeId[],
  color: number,
): Op => {
  const boards = ctx.read(boardPort);
  const colorCount = colorCountOf(ctx.read(teamsPort));
  return ctx.setState(
    withKeyedValues(
      ctx.state,
      { boardIndex, keys: edges, value: clamp(color, { min: 0, max: colorCount }) },
      {
        boardCount: boards.boards.length,
        keyCount: keyCountOf({ width: boards.size, height: boards.size }, "edge"),
      },
    ),
  );
};

const edgeTargetOf = (target: Target) => (target.kind === "edge" ? target : undefined);

const dragValueFor = (ctx: WallsContext, boardIndex: number, edge: EdgeId): number => {
  const color = ctx.local.paintColor;
  return valueAt(ctx.state, boardIndex, edge) === color ? 0 : color;
};

const drawEdge = (ctx: WallsContext, target: Target, value: number): readonly Op[] => {
  const edge = edgeTargetOf(target);
  return edge === undefined ? NO_OPS : [writeEdges(ctx, edge.boardIndex, [edge.edge], value)];
};

const rowAt = (ctx: WallsContext, boardIndex: number): number[] => {
  const board = ctx.read(boardPort).boards[boardIndex];
  return board === undefined ? [] : rowOf(ctx.state, boardIndex, keyCountOf(board.lattice, "edge"));
};

const sideEdgesAt = (ctx: WallsContext, boardIndex: number, key: number, side: Side): EdgeId[] => {
  const board = ctx.read(boardPort).boards[boardIndex];
  return board === undefined ? [] : sideEdges(topologyOf(board), key, side);
};

const sidesNode = (ctx: WallsContext, boardIndex: number, key: number): ViewNode<WallsIntent> => {
  const color = menuColor(ctx.local.paintColor, colorCountOf(ctx.read(teamsPort)));
  const row = rowAt(ctx, boardIndex);
  const button = (side: Side): ViewNode<WallsIntent> => {
    const on = color !== 0 && isSideOn(row, sideEdgesAt(ctx, boardIndex, key, side), color);
    return {
      kind: "button",
      icon: SIDE_ARROW[side],
      label: wallsMessages.sides[side],
      intent: { kind: "toggle-side", boardIndex, key, side },
      pressed: on,
      disabled: color === 0,
      tint: on ? paletteColor(color) : undefined,
    };
  };
  return {
    kind: "sides",
    top: button("top"),
    right: button("right"),
    bottom: button("bottom"),
    left: button("left"),
  };
};

export const wallsPlugin = definePlugin<WallsShape>({
  id: "walls",
  tag: 21,
  label: wallsMessages.label,
  icon: "fence",
  state: wallsState,
  local: wallsLocal,
  decorateEdge: (ctx, boardIndex, edge) => {
    const board = ctx.read(boardPort).boards[boardIndex];
    if (board === undefined || !topologyOf(board).isVisibleEdge(edge)) return undefined;
    const value = valueAt(ctx.state, boardIndex, edge);
    if (value > colorCountOf(ctx.read(teamsPort))) return undefined;
    const color = paletteColorOrNone(value);
    return color === undefined ? undefined : { color };
  },
  tools: [
    {
      id: "draw",
      label: wallsMessages.drawTool,
      icon: "brick-wall",
      listensTo: ["edge"],
      options: (ctx) => [
        wallSwatches(colorCountOf(ctx.read(teamsPort)), ctx.local.paintColor, CHOOSE_PAINT_COLOR),
      ],
      press: (ctx, target) => {
        const edge = edgeTargetOf(target);
        const value = edge === undefined ? 0 : dragValueFor(ctx, edge.boardIndex, edge.edge);
        return { ops: drawEdge(ctx, target, value), memo: value };
      },
      enter: (ctx, target, memo) => ({ ops: drawEdge(ctx, target, memo), memo }),
    },
  ],
  views: {
    cellMenu: (ctx, { boardIndex, tile }) => ({
      label: wallsMessages.section,
      icon: "brick-wall",
      children: [sidesNode(ctx, boardIndex, tile.key)],
    }),
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "choose-paint-color": {
        const paintColor = numberInputOf(input);
        return paintColor === undefined ? NO_OPS : [ctx.setLocal({ paintColor })];
      }
      case "toggle-side": {
        const { boardIndex, key, side } = intent;
        const color = menuColor(ctx.local.paintColor, colorCountOf(ctx.read(teamsPort)));
        const edges = sideEdgesAt(ctx, boardIndex, key, side);
        if (edges.length === 0) return NO_OPS;
        const next = toggledSideValue(rowAt(ctx, boardIndex), edges, color);
        return [writeEdges(ctx, boardIndex, edges, next)];
      }
    }
  },
});
