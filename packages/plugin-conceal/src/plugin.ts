import { tokenColor } from "@any-bingo/contract/color.ts";
import { valueAt } from "@any-bingo/contract/keyed.ts";
import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { SharedStateDecl } from "@any-bingo/contract/state.ts";
import { booleanInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import {
  hiddenBoardBitsCodec,
  isBoardHidden,
  withBoardHidden,
  type HiddenBoardBits,
} from "#/hiddenBoards.ts";
import { concealMessages } from "#/messages.ts";

type ConcealIntent = { readonly kind: "hide-board"; readonly boardIndex: number };

type ConcealShape = {
  readonly state: HiddenBoardBits;
  readonly intent: ConcealIntent;
  readonly ports: readonly [typeof tileColorPort];
};

type ConcealContext = ContextOf<ConcealShape>;

const UNPAINTED = 0;

export const concealState: SharedStateDecl<HiddenBoardBits> = {
  codec: hiddenBoardBitsCodec,
  lifetime: "persistent",
  empty: () => 0,
};

const BOARD_TOGGLES = [
  { boardIndex: 0, icon: "panel-left-close", label: concealMessages.hideIconsLeft },
  { boardIndex: 1, icon: "panel-right-close", label: concealMessages.hideIconsRight },
] as const;

const settingsOf = (ctx: ConcealContext): readonly ViewNode<ConcealIntent>[] => [
  {
    kind: "group",
    label: concealMessages.defaultColor,
    arrangement: "wrap",
    children: [
      {
        kind: "swatch",
        label: concealMessages.defaultColor,
        color: tokenColor(ctx.state > 0 ? "concealed" : "unpainted"),
      },
      ...BOARD_TOGGLES.map(({ boardIndex, icon, label }): ViewNode<ConcealIntent> => ({
        kind: "toggle",
        icon,
        label,
        pressed: isBoardHidden(ctx.state, boardIndex),
        intent: { kind: "hide-board", boardIndex },
      })),
    ],
  },
];

export const concealPlugin = definePlugin<ConcealShape>({
  id: "conceal",
  tag: 11,
  label: concealMessages.label,
  icon: "eye-off",
  state: concealState,
  consumes: [tileColorPort],
  layer: "cover",
  decorateTile: (ctx, { boardIndex, tile, tileIndex }) => {
    if (!isBoardHidden(ctx.state, boardIndex)) return undefined;
    const isPainted = valueAt(ctx.read(tileColorPort), boardIndex, tile.key) !== UNPAINTED;
    return isPainted
      ? undefined
      : {
          background: tokenColor("concealed"),
          content: { kind: "concealed", label: String(tileIndex) },
          hidesBadgeText: true,
        };
  },
  views: {
    settings: { group: "marker", render: settingsOf },
  },
  handleIntent: (ctx, intent, input) => {
    const hidden = booleanInputOf(input);
    return hidden === undefined
      ? NO_OPS
      : [ctx.setState(withBoardHidden(ctx.state, intent.boardIndex, hidden))];
  },
});
