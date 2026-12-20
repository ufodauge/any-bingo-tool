import { paletteColorOrNone } from "@any-bingo/contract/color.ts";
import {
  representativeColorOf,
  teamsPort,
  type TeamNumber,
} from "@any-bingo/contract/ports/teams.ts";
import type { LogEntry, ViewNode } from "@any-bingo/contract/view.ts";
import { boardOfTeam } from "@any-bingo/rule-kit/ownership.ts";

import type { ShapesContext, ShapesIntent } from "#/intent.ts";
import { shapesMessages } from "#/messages.ts";
import { sameIconOn } from "#/sameIcon.ts";
import { LOG_VISIBLE, scoreOf } from "#/state.ts";

const logEntriesOf = (ctx: ShapesContext, team: TeamNumber): LogEntry[] =>
  ctx.state.log
    .map((settlement, index, log) => ({
      settlement,
      ordinal: log.slice(0, index).filter(({ batch }) => batch === settlement.batch).length,
    }))
    .filter(({ settlement }) => settlement.team === team)
    .toReversed()
    .map(({ settlement, ordinal }) => ({
      id: `${settlement.batch}-${ordinal}`,
      label: shapesMessages.shapeNames[settlement.shape],
      amount: settlement.points,
      ...(settlement.batch === ctx.state.batch ? { fresh: true as const } : {}),
    }));

const sameIconCounterOf = (ctx: ShapesContext, team: TeamNumber): ViewNode<ShapesIntent>[] => {
  const sameIcon = sameIconOn(ctx.state, boardOfTeam(team));
  return sameIcon === undefined
    ? []
    : [{ kind: "counter", label: shapesMessages.sameIconLeft, value: sameIcon.roundsLeft }];
};

export const teamColumnOf = (ctx: ShapesContext, team: TeamNumber): ViewNode<ShapesIntent>[] => [
  {
    kind: "counter",
    label: shapesMessages.score,
    value: scoreOf(ctx.state, team),
    mark: paletteColorOrNone(representativeColorOf(ctx.read(teamsPort), team)),
  },
  {
    kind: "log",
    label: shapesMessages.log,
    capacity: LOG_VISIBLE,
    entries: logEntriesOf(ctx, team),
  },
  ...sameIconCounterOf(ctx, team),
];
