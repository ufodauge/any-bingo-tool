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
import { booleanInputOf, type ViewNode } from "@any-bingo/contract/view.ts";

import { moveTilesLocal, type GrabbedTile, type MoveTilesLocal } from "#/grab.ts";
import { keptFeaturesState, withCarried, type KeptFeatures } from "#/kept.ts";
import { moveTilesMessages } from "#/messages.ts";

type MoveTilesIntent = { readonly kind: "carry"; readonly tag: FeatureTag };

type MoveTilesShape = {
  readonly state: KeptFeatures;
  readonly local: MoveTilesLocal;
  readonly intent: MoveTilesIntent;
  readonly memo: GrabbedTile | undefined;
};

type MoveTilesContext = ContextOf<MoveTilesShape>;

const NOT_GRABBED: MoveTilesLocal = { grab: null };

const movingOf = (ctx: MoveTilesContext): readonly FeatureTag[] =>
  movingTagsOf(ctx.read(occupancyPort), ctx.state);

const isOccupied = (ctx: MoveTilesContext, { boardIndex, key }: GrabbedTile): boolean =>
  isTileOccupied(ctx.read(occupancyPort), movingOf(ctx), boardIndex, key);

const releaseGrab = (ctx: MoveTilesContext): readonly Op[] =>
  ctx.local.grab === null ? NO_OPS : [ctx.setLocal(NOT_GRABBED)];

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
  local: moveTilesLocal,
  layer: "mark",
  decorateTile: (ctx, { boardIndex, tile }) => {
    const { grab } = ctx.local;
    const isCandidate =
      grab !== null &&
      grab.boardIndex === boardIndex &&
      grab.key !== tile.key &&
      isOccupied(ctx, grab) &&
      !isOccupied(ctx, { boardIndex, key: tile.key });
    return isCandidate ? { marks: ["candidate"] } : undefined;
  },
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
      press: (ctx, target) => {
        const grab = tileOf(target);
        const grabbed = grab !== undefined && isOccupied(ctx, grab);
        return grabbed
          ? { ops: [ctx.setLocal({ grab })], memo: grab }
          : { ops: releaseGrab(ctx), memo: undefined };
      },
      release: (ctx, target, memo) => [
        ...releaseGrab(ctx),
        ...(memo === undefined ? NO_OPS : relocationOps(ctx, memo, tileOf(target))),
      ],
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
