import {
  keyCountOf,
  keyedRowsState,
  valueAt,
  withKeyedValues,
  type KeyedRows,
} from "@any-bingo/contract/keyed.ts";
import { PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import { numberInputOf, textInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { matchingIcons, pickRandomReplacement } from "#/filter.ts";
import { replaceContentLocal, type ReplaceContentLocal } from "#/filterText.ts";
import { replaceContentMessages } from "#/messages.ts";

export const REPLACE_CONTENT_VALUE_MAX = PIECE_ICON_MAX + 1;

type TileAddress = { readonly boardIndex: number; readonly key: number };

type ReplaceContentIntent =
  | { readonly kind: "filter" }
  | ({ readonly kind: "choose" } & TileAddress)
  | ({ readonly kind: "pick-random" } & TileAddress)
  | ({ readonly kind: "clear" } & TileAddress);

// const FILTER: ReplaceContentIntent = { kind: "filter" };

type ReplaceContentShape = {
  readonly state: KeyedRows;
  readonly local: ReplaceContentLocal;
  readonly intent: ReplaceContentIntent;
};

type ReplaceContentContext = ContextOf<ReplaceContentShape>;

export const replaceContentState = keyedRowsState({
  keySpace: "tile",
  lifetime: "round",
  valueMax: REPLACE_CONTENT_VALUE_MAX,
  movesWithTile: true,
});

const replaceTileOp = (
  ctx: ReplaceContentContext,
  { boardIndex, key }: TileAddress,
  value: number,
): Op => {
  const boards = ctx.read(boardPort);
  return ctx.setState(
    withKeyedValues(
      ctx.state,
      { boardIndex, keys: [key], value },
      {
        boardCount: boards.boards.length,
        keyCount: keyCountOf({ width: boards.size, height: boards.size }, "tile"),
      },
    ),
  );
};

const isValueInRange = (ctx: ReplaceContentContext, value: number): boolean =>
  Number.isInteger(value) && value >= 0 && value <= ctx.read(iconsPort).items.length;

const resourceOf = (value: number): number | undefined => (value === 0 ? undefined : value - 1);

const menuChildren = (
  ctx: ReplaceContentContext,
  address: TileAddress,
): readonly ViewNode<ReplaceContentIntent>[] => {
  const value = valueAt(ctx.state, address.boardIndex, address.key);
  const matches = matchingIcons(ctx.read(iconsPort).items, ctx.local.filter);
  return [
    {
      kind: "group",
      arrangement: "row",
      children: [
        { kind: "resource-image", resource: resourceOf(value) },
        // {
        //   kind: "search",
        //   icon: "search",
        //   label: replaceContentMessages.filter,
        //   value: ctx.local.filter,
        //   intent: FILTER,
        // },
        {
          kind: "button",
          icon: "dice-5",
          label: replaceContentMessages.random,
          intent: { kind: "pick-random", ...address },
          disabled: matches.length === 0,
        },
        ...(value === 0
          ? []
          : [
              {
                kind: "button",
                icon: "undo-2",
                label: replaceContentMessages.clear,
                intent: { kind: "clear", ...address },
              } satisfies ViewNode<ReplaceContentIntent>,
            ]),
      ],
    },
    {
      kind: "resource-choices",
      label: replaceContentMessages.choices,
      items: matches.map(({ index }) => index),
      selected: resourceOf(value),
      presentation: "inline",
      intent: { kind: "choose", ...address },
    },
  ];
};

export const replaceContentPlugin = definePlugin<ReplaceContentShape>({
  id: "replace-content",
  tag: 23,
  label: replaceContentMessages.label,
  icon: "replace",
  state: replaceContentState,
  local: replaceContentLocal,
  layer: "content",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const index = resourceOf(valueAt(ctx.state, boardIndex, tile.key));
    const known = index !== undefined && index < ctx.read(iconsPort).items.length;
    return known ? { content: { kind: "resource", index } } : undefined;
  },
  views: {
    cellMenu: (ctx, { boardIndex, tile }) => ({
      label: replaceContentMessages.section,
      icon: "replace",
      children: menuChildren(ctx, { boardIndex, key: tile.key }),
    }),
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "filter": {
        const filter = textInputOf(input);
        return filter === undefined ? NO_OPS : [ctx.setLocal({ filter })];
      }
      case "choose": {
        const resource = numberInputOf(input);
        return resource !== undefined && isValueInRange(ctx, resource + 1)
          ? [replaceTileOp(ctx, intent, resource + 1)]
          : NO_OPS;
      }
      case "clear":
        return [replaceTileOp(ctx, intent, 0)];
      case "pick-random": {
        const current = valueAt(ctx.state, intent.boardIndex, intent.key);
        const random = ctx.random(intent.boardIndex, intent.key, current);
        const picked = pickRandomReplacement(
          matchingIcons(ctx.read(iconsPort).items, ctx.local.filter),
          current,
          () => random.next(),
        );
        return picked === undefined ? NO_OPS : [replaceTileOp(ctx, intent, picked)];
      }
    }
  },
});
