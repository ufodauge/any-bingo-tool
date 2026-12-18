import type { Op } from "@any-bingo/contract/op.ts";
import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import {
  isTileOccupied,
  movingTagsOf,
  occupancyPort,
  type FeatureTag,
} from "@any-bingo/contract/ports/occupancy.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import type { TileKey } from "@any-bingo/contract/topology/topology.ts";
import { booleanInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { keptFeaturesState, withCarried, type KeptFeatures } from "#/kept.ts";
import { moveTilesMessages } from "#/messages.ts";

export type GrabbedTile = { readonly boardIndex: number; readonly key: TileKey };

type MoveTilesIntent = { readonly kind: "carry"; readonly tag: FeatureTag };

type MoveTilesShape = {
  readonly state: KeptFeatures;
  readonly intent: MoveTilesIntent;
  readonly memo: GrabbedTile | undefined;
};

type MoveTilesContext = ContextOf<MoveTilesShape>;

const movingOf = (ctx: MoveTilesContext): readonly FeatureTag[] =>
  movingTagsOf(ctx.read(occupancyPort), ctx.state);

const isOccupied = (ctx: MoveTilesContext, { boardIndex, key }: GrabbedTile): boolean =>
  isTileOccupied(ctx.read(occupancyPort), movingOf(ctx), boardIndex, key);

const tileOf = (target: Target): GrabbedTile | undefined =>
  target.kind === "tile" ? { boardIndex: target.boardIndex, key: target.key } : undefined;

const relocationOps = (
  ctx: MoveTilesContext,
  grab: GrabbedTile,
  drop: GrabbedTile | undefined,
): readonly Op[] =>
  drop === undefined ||
  drop.boardIndex !== grab.boardIndex ||
  drop.key === grab.key ||
  isOccupied(ctx, drop)
    ? NO_OPS
    : [
        {
          kind: "relocate-tile",
          boardIndex: grab.boardIndex,
          from: grab.key,
          to: drop.key,
          features: movingOf(ctx),
        },
      ];

const settingsOf = (ctx: MoveTilesContext): readonly ViewNode<MoveTilesIntent>[] => [
  {
    kind: "group",
    label: moveTilesMessages.carried,
    arrangement: "wrap",
    children: ctx
      .read(occupancyPort)
      .features.map(({ tag, icon, label }): ViewNode<MoveTilesIntent> => ({
        kind: "toggle",
        icon,
        label,
        pressed: !ctx.state.includes(tag),
        intent: { kind: "carry", tag },
      })),
  },
];

export const moveTilesPlugin = definePlugin<MoveTilesShape>({
  id: "move-tiles",
  tag: 24,
  label: moveTilesMessages.label,
  icon: "grab",
  conditions: [{ kind: "unit-cells" }, { kind: "empty-contents" }],
  state: keptFeaturesState,
  tools: [
    {
      id: "move",
      label: moveTilesMessages.tool,
      icon: "grab",
      listensTo: ["tile"],
      grabbable: (ctx, target) => {
        const tile = tileOf(target);
        return tile !== undefined && isOccupied(ctx, tile);
      },
      ghost: (ctx) => ({ kind: "tile", features: movingOf(ctx) }),
      droppable: (ctx, target, memo) =>
        memo !== undefined && relocationOps(ctx, memo, tileOf(target)).length > 0,
      press: (ctx, target) => {
        const grab = tileOf(target);
        return {
          ops: NO_OPS,
          memo: grab !== undefined && isOccupied(ctx, grab) ? grab : undefined,
        };
      },
      release: (ctx, target, memo) =>
        memo === undefined ? NO_OPS : relocationOps(ctx, memo, tileOf(target)),
    },
  ],
  views: {
    settings: { group: "marker", render: settingsOf },
  },
  handleIntent: (ctx, intent, input) => {
    const carried = booleanInputOf(input);
    return carried === undefined
      ? NO_OPS
      : [ctx.setState(withCarried(ctx.state, intent.tag, carried))];
  },
});
