import { valueAt } from "@any-bingo/contract/keyed.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import { teamOfBoard } from "@any-bingo/rule-kit/ownership.ts";
import {
  isDrafted,
  isDraftedAt,
  phaseOf,
  placementsLeftOf,
  toggleDraft,
} from "@any-bingo/rule-kit/turn/flow.ts";
import { SHAPE_TURN_PLAN } from "@any-bingo/rule-kit/turn/plan.ts";

import type { ShapesContext } from "#/intent.ts";
import { isAwaitingPick, isFinished, keysOnBoard, type ShapesState } from "#/state.ts";

export const isPlacementStopped = (state: ShapesState): boolean =>
  isFinished(state) || isAwaitingPick(state);

const isUnpaintedAndFree = (ctx: ShapesContext, boardIndex: number, key: number): boolean =>
  valueAt(ctx.read(tileColorPort), boardIndex, key) === 0 &&
  !keysOnBoard(ctx.state.obstacles, boardIndex).includes(key);

const isPlacementOpen = (ctx: ShapesContext): boolean =>
  !isPlacementStopped(ctx.state) && phaseOf(SHAPE_TURN_PLAN, ctx.state.turn).kind === "placing";

export const isPlacementCandidate = (
  ctx: ShapesContext,
  boardIndex: number,
  key: number,
): boolean =>
  isPlacementOpen(ctx) &&
  isUnpaintedAndFree(ctx, boardIndex, key) &&
  !isDraftedAt(ctx.state.turn, boardIndex, key) &&
  placementsLeftOf(SHAPE_TURN_PLAN, ctx.state.turn, ctx.read(teamsPort), teamOfBoard(boardIndex)) >
    0;

export const toggleDraftOnClick = (ctx: ShapesContext, target: Target): readonly Op[] => {
  if (target.kind !== "tile" || isPlacementStopped(ctx.state)) return NO_OPS;
  const entry = {
    team: teamOfBoard(target.boardIndex),
    boardIndex: target.boardIndex,
    key: target.key,
  };
  const { turn } = ctx.state;
  const placeable =
    isDrafted(turn, entry) || isUnpaintedAndFree(ctx, target.boardIndex, target.key);
  const next = placeable ? toggleDraft(SHAPE_TURN_PLAN, turn, ctx.read(teamsPort), entry) : turn;
  return next === turn ? NO_OPS : [ctx.setState({ ...ctx.state, turn: next })];
};
