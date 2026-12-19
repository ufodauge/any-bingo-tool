import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { tileBoundPort } from "@any-bingo/contract/ports/tileBound.ts";
import { booleanInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { isCarried, withCarried } from "#/kept.ts";
import { tileMoveMessages } from "#/messages.ts";
import { tileMoveState, type KeptTags } from "#/state.ts";

type TileMoveIntent = { readonly kind: "carry"; readonly tag: number };

type TileMoveShape = {
  readonly state: KeptTags;
  readonly intent: TileMoveIntent;
};

type TileMoveContext = ContextOf<TileMoveShape>;

const carryToggles = (ctx: TileMoveContext): readonly ViewNode<TileMoveIntent>[] =>
  ctx.read(tileBoundPort).features.map(({ tag, icon, label }) => ({
    kind: "toggle",
    icon,
    label,
    pressed: isCarried(ctx.state, tag),
    intent: { kind: "carry", tag },
  }));

export const tileMovePlugin = definePlugin<TileMoveShape>({
  id: "tile-move",
  tag: 26,
  label: tileMoveMessages.label,
  icon: "move",
  enabledByDefault: true,
  state: tileMoveState,
  tileMove: { keptTags: (kept) => kept },
  views: {
    settings: (ctx) => {
      const toggles = carryToggles(ctx);
      return toggles.length === 0
        ? []
        : [
            {
              kind: "group",
              label: tileMoveMessages.carried,
              arrangement: "wrap",
              children: toggles,
            },
          ];
    },
  },
  handleIntent: (ctx, { tag }, input) => {
    const carried = booleanInputOf(input);
    if (carried === undefined) return NO_OPS;
    const next = withCarried(ctx.state, tag, carried);
    return [ctx.setState(next)];
  },
});
