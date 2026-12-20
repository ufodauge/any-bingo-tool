import type {
  Afterimage,
  TileContent,
  TileDecoration,
  TileMark,
} from "@any-bingo/contract/appearance.ts";
import { paletteColorOrNone } from "@any-bingo/contract/color.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import { representativeColorOf, teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { denialMarkOf } from "@any-bingo/rule-kit/enforcement.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";
import { draftMarkAt, draftPreviewAt } from "@any-bingo/rule-kit/turn/controls.ts";
import { phaseOf } from "@any-bingo/rule-kit/turn/flow.ts";
import { SHAPE_TURN_PLAN } from "@any-bingo/rule-kit/turn/plan.ts";

import type { ShapesContext } from "#/intent.ts";
import { isPlacementCandidate } from "#/placement.ts";
import { shownSameIconAt } from "#/sameIcon.ts";
import { isAwaitingPick, isFinished, freshSettlementsOf, keysOnBoard } from "#/state.ts";

export const isPickCandidate = (ctx: ShapesContext, boardIndex: number, key: number): boolean => {
  const { pending, obstacles } = ctx.state;
  return (
    pending !== undefined &&
    boardIndex === boardOfTeam(pending.team) &&
    keysOnBoard(obstacles, boardIndex).includes(key)
  );
};

const isIdleAt = (ctx: ShapesContext, boardIndex: number, key: number): boolean =>
  isAwaitingPick(ctx.state)
    ? !isPickCandidate(ctx, boardIndex, key)
    : isFinished(ctx.state) || phaseOf(SHAPE_TURN_PLAN, ctx.state.turn).kind === "awaiting-winner";

const tileMarksOf = (ctx: ShapesContext, boardIndex: number, key: number): TileMark[] => {
  const draft = draftMarkAt(ctx.state.turn, boardIndex, key);
  const isObstacle = keysOnBoard(ctx.state.obstacles, boardIndex).includes(key);
  const isInvincible = keysOnBoard(ctx.state.invincible, boardIndex).includes(key);
  const isCandidate =
    isPlacementCandidate(ctx, boardIndex, key) || isPickCandidate(ctx, boardIndex, key);
  return [
    ...(draft === undefined ? [] : [draft]),
    ...(isObstacle ? ["obstacle" as const, denialMarkOf(ctx.state.enforcement)] : []),
    ...(isInvincible ? ["invincible" as const] : []),
    ...(isCandidate ? ["candidate" as const] : []),
    ...(isIdleAt(ctx, boardIndex, key) ? ["idle" as const] : []),
  ];
};

const afterimageAt = (
  ctx: ShapesContext,
  boardIndex: number,
  key: number,
): Afterimage | undefined => {
  const fresh = freshSettlementsOf(ctx.state).filter(
    ({ team, consumed }) => boardOfTeam(team) === boardIndex && consumed.includes(key),
  );
  const color = paletteColorOrNone(representativeColorOf(ctx.read(teamsPort), fresh[0]?.team ?? 0));
  return fresh.length === 0 || color === undefined
    ? undefined
    : { id: String(ctx.state.batch), color };
};

export const tileDecorationOf = (
  ctx: ShapesContext,
  boardIndex: number,
  key: number,
): TileDecoration | undefined => {
  const marks = tileMarksOf(ctx, boardIndex, key);
  const preview = draftPreviewAt(ctx.state.turn, ctx.read(teamsPort), boardIndex, key);
  const afterimage = afterimageAt(ctx, boardIndex, key);
  const sameIcon = shownSameIconAt(ctx.state, boardIndex, key, ctx.read(iconsPort).items.length);
  const content: TileContent | undefined =
    sameIcon === undefined ? undefined : { kind: "resource", index: sameIcon };
  return marks.length === 0 &&
    preview === undefined &&
    afterimage === undefined &&
    content === undefined
    ? undefined
    : { marks, preview, afterimage, content };
};
