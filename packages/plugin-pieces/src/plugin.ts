import { paletteColor, paletteColorOrNone, type ColorRef } from "@any-bingo/contract/color.ts";
import { PIECE_ICON_MAX } from "@any-bingo/contract/limits.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import { colorCountOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";
import { numberInputOf, textInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { badgeIdOf, pieceIndexOf } from "#/badge.ts";
import { piecesMessages } from "#/messages.ts";
import { canPlace, movePiece, placePiece, relabelPiece, removePiece } from "#/rows.ts";
import { piecesLocal, type PiecesLocal } from "#/selection.ts";
import { piecesState, type PieceRows } from "#/state.ts";

type TileAddress = { readonly boardIndex: number; readonly key: number };

type PiecesIntent =
  | { readonly kind: "choose-icon" }
  | { readonly kind: "choose-color" }
  | ({ readonly kind: "place" } & TileAddress)
  | { readonly kind: "remove"; readonly boardIndex: number; readonly index: number }
  | { readonly kind: "relabel"; readonly boardIndex: number; readonly index: number };

const CHOOSE_ICON: PiecesIntent = { kind: "choose-icon" };
const CHOOSE_COLOR: PiecesIntent = { kind: "choose-color" };

type PieceGrab = { readonly boardIndex: number; readonly index: number };

type PiecesShape = {
  readonly state: PieceRows;
  readonly local: PiecesLocal;
  readonly intent: PiecesIntent;
  readonly memo: PieceGrab | undefined;
};

type PiecesContext = ContextOf<PiecesShape>;

const ringOf = (ctx: PiecesContext, color: number): ColorRef | undefined =>
  color <= colorCountOf(ctx.read(teamsPort)) ? paletteColorOrNone(color) : undefined;

const resourceOf = (ctx: PiecesContext, icon: number): number | undefined =>
  icon < ctx.read(iconsPort).items.length ? icon : undefined;

const hasBoard = (ctx: PiecesContext, boardIndex: number): boolean =>
  boardIndex >= 0 && boardIndex < ctx.read(boardPort).boards.length;

const placeSelectedPiece = (
  ctx: PiecesContext,
  { boardIndex, key }: TileAddress,
): readonly Op[] => {
  if (!hasBoard(ctx, boardIndex)) return NO_OPS;
  const icon = clamp(Math.trunc(ctx.local.icon), { min: 0, max: PIECE_ICON_MAX });
  const color = clamp(Math.trunc(ctx.local.color), {
    min: 0,
    max: colorCountOf(ctx.read(teamsPort)),
  });
  const next = placePiece(ctx.state, boardIndex, { key, icon, color, label: "" });
  return next === ctx.state ? NO_OPS : [ctx.setState(next)];
};

const removeOps = (ctx: PiecesContext, boardIndex: number, index: number): readonly Op[] => {
  const next = removePiece(ctx.state, boardIndex, index);
  return next === ctx.state ? NO_OPS : [ctx.setState(next)];
};

const dropKeyOf = (target: Target): { boardIndex: number; key: number } | undefined =>
  target.kind === "tile" || target.kind === "badge"
    ? { boardIndex: target.boardIndex, key: target.key }
    : undefined;

const dropPiece = (ctx: PiecesContext, target: Target, grab: PieceGrab): readonly Op[] => {
  const drop = dropKeyOf(target);
  const piece = ctx.state[grab.boardIndex]?.[grab.index];
  if (drop === undefined || piece === undefined || drop.boardIndex !== grab.boardIndex) {
    return NO_OPS;
  }
  return drop.key === piece.key
    ? removeOps(ctx, grab.boardIndex, grab.index)
    : [ctx.setState(movePiece(ctx.state, grab.boardIndex, grab.index, drop.key))];
};

const piecesAt = (ctx: PiecesContext, { boardIndex, key }: TileAddress) =>
  (ctx.state[boardIndex] ?? []).flatMap((piece, index) =>
    piece.key === key ? [{ piece, index }] : [],
  );

const menuChildren = (
  ctx: PiecesContext,
  address: TileAddress,
): readonly ViewNode<PiecesIntent>[] => [
  {
    kind: "group",
    arrangement: "wrap",
    children: [
      ...piecesAt(ctx, address).map(({ piece, index }): ViewNode<PiecesIntent> => ({
        kind: "group",
        arrangement: "row",
        children: [
          {
            kind: "resource-image",
            resource: resourceOf(ctx, piece.icon),
            ring: ringOf(ctx, piece.color),
          },
          {
            kind: "text-field",
            label: piecesMessages.labelField,
            value: piece.label,
            intent: { kind: "relabel", boardIndex: address.boardIndex, index },
          },
          {
            kind: "button",
            icon: "x",
            label: piecesMessages.remove,
            intent: { kind: "remove", boardIndex: address.boardIndex, index },
          },
        ],
      })),
      {
        kind: "button",
        icon: "plus",
        label: piecesMessages.place,
        intent: { kind: "place", ...address },
        disabled: !canPlace(ctx.state, address.boardIndex),
      },
    ],
  },
];

const optionNodes = (ctx: PiecesContext): readonly ViewNode<PiecesIntent>[] => {
  const iconCount = ctx.read(iconsPort).items.length;
  const colorCount = colorCountOf(ctx.read(teamsPort));
  return [
    {
      kind: "resource-choices",
      label: piecesMessages.options,
      items: Array.from({ length: iconCount }, (_, i) => i),
      selected: resourceOf(ctx, ctx.local.icon),
      ring: ringOf(ctx, ctx.local.color),
      presentation: "popover",
      intent: CHOOSE_ICON,
    },
    {
      kind: "swatches",
      label: piecesMessages.colorChoices,
      colors: Array.from({ length: colorCount }, (_, i): ColorRef => paletteColor(i + 1)),
      itemLabels: Array.from({ length: colorCount }, (_, i) => piecesMessages.colorNumber(i + 1)),
      shape: "ring",
      none: { icon: "ban", label: piecesMessages.noColor },
      selected: ctx.local.color,
      intent: CHOOSE_COLOR,
    },
  ];
};

export const piecesPlugin = definePlugin<PiecesShape>({
  id: "pieces",
  tag: 22,
  label: piecesMessages.label,
  icon: "users",
  state: piecesState,
  local: piecesLocal,
  layer: "mark",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const badges = piecesAt(ctx, { boardIndex, key: tile.key }).map(({ piece, index }) => ({
      id: badgeIdOf(index),
      resource: resourceOf(ctx, piece.icon),
      ring: ringOf(ctx, piece.color),
      text: piece.label === "" ? undefined : piece.label,
    }));
    return badges.length === 0 ? undefined : { badges };
  },
  tools: [
    {
      id: "place",
      label: piecesMessages.placeTool,
      icon: "user",
      listensTo: ["tile", "badge"],
      grabbable: (_ctx, target) => target.kind === "badge",
      ghost: () => ({ kind: "badge" }),
      droppable: (ctx, target, memo) => {
        const drop = dropKeyOf(target);
        const piece = memo === undefined ? undefined : ctx.state[memo.boardIndex]?.[memo.index];
        return (
          drop !== undefined &&
          memo !== undefined &&
          piece !== undefined &&
          drop.boardIndex === memo.boardIndex &&
          drop.key !== piece.key
        );
      },
      options: optionNodes,
      press: (ctx, target) => {
        if (target.kind === "tile")
          return { ops: placeSelectedPiece(ctx, target), memo: undefined };
        const index = target.kind === "badge" ? pieceIndexOf(target.badgeId) : undefined;
        return {
          ops: NO_OPS,
          memo: index === undefined ? undefined : { boardIndex: target.boardIndex, index },
        };
      },
      release: (ctx, target, memo) => (memo === undefined ? NO_OPS : dropPiece(ctx, target, memo)),
    },
  ],
  views: {
    cellMenu: (ctx, { boardIndex, tile }) => ({
      label: piecesMessages.section,
      icon: "user-round",
      children: menuChildren(ctx, { boardIndex, key: tile.key }),
    }),
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "choose-icon": {
        const icon = numberInputOf(input);
        return icon === undefined ? NO_OPS : [ctx.setLocal({ ...ctx.local, icon })];
      }
      case "choose-color": {
        const color = numberInputOf(input);
        return color === undefined ? NO_OPS : [ctx.setLocal({ ...ctx.local, color })];
      }
      case "place":
        return placeSelectedPiece(ctx, intent);
      case "remove":
        return removeOps(ctx, intent.boardIndex, intent.index);
      case "relabel": {
        const label = textInputOf(input);
        if (label === undefined) return NO_OPS;
        const next = relabelPiece(ctx.state, intent.boardIndex, intent.index, label);
        return next === ctx.state ? NO_OPS : [ctx.setState(next)];
      }
    }
  },
});
