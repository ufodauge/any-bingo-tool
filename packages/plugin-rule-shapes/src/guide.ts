import { teamsPort } from "@any-bingo/contract/ports/teams.ts";
import type { FlowStep } from "@any-bingo/contract/view.ts";
import { teamColorRef, boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";
import {
  composeGuide,
  finishedTail,
  turnFlow,
  type Guide,
  type Tail,
} from "@any-bingo/rule-kit/turn/guide.ts";
import { SHAPE_TURN_PLAN } from "@any-bingo/rule-kit/turn/plan.ts";

import {
  NEW_GAME,
  PICK_OBSTACLE,
  wrapTurn,
  type ShapesContext,
  type ShapesIntent,
} from "#/intent.ts";
import { shapesMessages } from "#/messages.ts";
import { isAwaitingPick, isFinished, keysOnBoard } from "#/state.ts";

const pickStepOf = (ctx: ShapesContext): FlowStep => ({
  icon: "mouse-pointer-click",
  label: shapesMessages.pickObstacle,
  tint: teamColorRef(ctx.read(teamsPort), ctx.state.pending?.team ?? 0),
  quotas: [],
});

const tailOf = (ctx: ShapesContext): Tail<ShapesIntent>[] => {
  const { champion } = ctx.state;
  return [
    ...(isAwaitingPick(ctx.state) ? [{ step: pickStepOf(ctx), reached: true, actions: [] }] : []),
    finishedTail({
      label: isFinished(ctx.state) ? shapesMessages.champion(champion) : shapesMessages.finish,
      tint: teamColorRef(ctx.read(teamsPort), champion),
      reached: isFinished(ctx.state),
      newGame: NEW_GAME,
    }),
  ];
};

export const guideOf = (ctx: ShapesContext): Guide<ShapesIntent> =>
  composeGuide(
    turnFlow({
      plan: SHAPE_TURN_PLAN,
      turn: ctx.state.turn,
      teams: ctx.read(teamsPort),
      wrap: wrapTurn,
    }),
    tailOf(ctx),
  );

export const pickPromptOf = (ctx: ShapesContext) => {
  const { pending } = ctx.state;
  if (pending === undefined) return undefined;
  const boardIndex = boardOfTeam(pending.team);
  return {
    kind: "pick-tile" as const,
    label: shapesMessages.pickObstacle,
    boardIndex,
    candidates: [...keysOnBoard(ctx.state.obstacles, boardIndex)],
    intent: PICK_OBSTACLE,
  };
};
