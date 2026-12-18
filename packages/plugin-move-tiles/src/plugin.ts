import type { Op } from "@any-bingo/contract/op.ts";
import { NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { isTileOccupied, occupancyPort } from "@any-bingo/contract/ports/occupancy.ts";
import type { Target } from "@any-bingo/contract/target.ts";

import { moveTilesLocal, type GrabbedTile, type MoveTilesLocal } from "#/grab.ts";
import { moveTilesMessages } from "#/messages.ts";

type MoveTilesShape = {
  readonly local: MoveTilesLocal;
  readonly memo: GrabbedTile | undefined;
};

type MoveTilesContext = ContextOf<MoveTilesShape>;

const NOT_GRABBED: MoveTilesLocal = { grab: null };

const isOccupied = (ctx: MoveTilesContext, { boardIndex, key }: GrabbedTile): boolean =>
  isTileOccupied(ctx.read(occupancyPort), boardIndex, key);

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
    : [{ kind: "relocate-tile", boardIndex: grab.boardIndex, from: grab.key, to: drop.key }];

export const moveTilesPlugin = definePlugin<MoveTilesShape>({
  id: "move-tiles",
  label: moveTilesMessages.label,
  icon: "grab",
  conditions: [{ kind: "unit-cells" }, { kind: "empty-contents" }],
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
});
