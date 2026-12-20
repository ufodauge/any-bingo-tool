import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { teamNumbersOf, teamsPort, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";
import { teamColorRef } from "@any-bingo/rule-kit/ownership.ts";

import type { ShapesContext, ShapesIntent } from "#/intent.ts";
import { shapesMessages } from "#/messages.ts";
import { grantResetRights } from "#/milestones.ts";

export const spendResetRight = (ctx: ShapesContext, boardIndex: number): readonly Op[] => {
  const { reset } = ctx.state;
  if (reset.status !== "granted" || reset.rights[boardIndex] !== 1) return NO_OPS;
  return [
    ctx.command(boardPort, { kind: "reseed", boardIndex }),
    ctx.setState({
      ...ctx.state,
      reset: { ...reset, rights: reset.rights.map((right, i) => (i === boardIndex ? 0 : right)) },
    }),
  ];
};

export const grantReset = (ctx: ShapesContext, team: TeamNumber): readonly Op[] =>
  ctx.state.reset.status === "awaiting-gm"
    ? [ctx.setState(grantResetRights(ctx.state, team, teamNumbersOf(ctx.read(teamsPort))))]
    : NO_OPS;

export const resetNodes = (ctx: ShapesContext, boardIndex: number): ViewNode<ShapesIntent>[] => {
  const { reset } = ctx.state;
  const teams = ctx.read(teamsPort);
  if (reset.status === "granted" && reset.rights[boardIndex] === 1) {
    return [
      {
        kind: "button",
        icon: "shuffle",
        label: shapesMessages.resetBoard(reset.holder),
        intent: { kind: "use-reset", boardIndex },
        tint: teamColorRef(teams, reset.holder),
      },
    ];
  }
  if (reset.status !== "awaiting-gm" || boardIndex !== 0) return [];
  return teamNumbersOf(teams).map((team) => ({
    kind: "button",
    icon: "hand",
    label: shapesMessages.grantReset(team),
    intent: { kind: "grant-reset", team },
    tint: teamColorRef(teams, team),
  }));
};
