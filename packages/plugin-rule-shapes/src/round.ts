import { rowOf } from "@any-bingo/contract/keyed.ts";
import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import {
  representativeColorOf,
  teamNumbersOf,
  teamsPort,
  type TeamNumber,
} from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { applyTurnIntent, type TurnIntent } from "@any-bingo/rule-kit/turn/controls.ts";
import { phaseOf } from "@any-bingo/rule-kit/turn/flow.ts";
import { clearPaintCommands } from "@any-bingo/rule-kit/turn/guide.ts";
import { SHAPE_TURN_PLAN } from "@any-bingo/rule-kit/turn/plan.ts";
import type { DraftEntry } from "@any-bingo/rule-kit/turn/state.ts";

import type { ShapesContext } from "#/intent.ts";
import { paintDiffCommands } from "#/paintDiff.ts";
import { isPlacementStopped } from "#/placement.ts";
import type { Position, Rules } from "#/position.ts";
import { resumeAfterPick, settleRound } from "#/settle.ts";
import { emptyShapesState } from "#/state.ts";

const rulesOf = (ctx: ShapesContext): Rules => ({
  side: ctx.read(boardPort).size,
  iconCount: ctx.read(iconsPort).items.length,
  teams: ctx.read(teamsPort),
  random: (...salt) => ctx.random(...salt),
});

const paintRowsOf = (ctx: ShapesContext): number[][] => {
  const { size, boards } = ctx.read(boardPort);
  const paint = ctx.read(tileColorPort);
  return boards.map((_, boardIndex) => rowOf(paint, boardIndex, size * size));
};

const commitOps = (ctx: ShapesContext, before: Position, after: Position): Op[] => [
  ctx.setState(after.state),
  ...paintDiffCommands(before.colors, after.colors).map((command) =>
    ctx.command(tileColorPort, command),
  ),
];

const placedOn = (
  ctx: ShapesContext,
  colors: readonly (readonly number[])[],
  entries: readonly DraftEntry[],
) => {
  const teams = ctx.read(teamsPort);
  return colors.map((row, boardIndex) =>
    row.map((color, key) => {
      const placed = entries.find((entry) => entry.boardIndex === boardIndex && entry.key === key);
      return placed === undefined ? color : representativeColorOf(teams, placed.team);
    }),
  );
};

const winnerFirst = (ctx: ShapesContext): TeamNumber[] => {
  const { winner } = ctx.state.turn;
  return [winner, ...teamNumbersOf(ctx.read(teamsPort)).filter((team) => team !== winner)];
};

const confirmRound = (ctx: ShapesContext): readonly Op[] => {
  const { state } = ctx;
  if (phaseOf(SHAPE_TURN_PLAN, state.turn).kind === "awaiting-winner") return NO_OPS;
  const { turn, confirmed } = applyTurnIntent(SHAPE_TURN_PLAN, state.turn, {
    kind: "confirm-draft",
  });
  const before: Position = { state, colors: paintRowsOf(ctx) };
  const settled = settleRound(
    rulesOf(ctx),
    { state: { ...state, turn }, colors: placedOn(ctx, before.colors, confirmed) },
    winnerFirst(ctx),
  );
  return commitOps(ctx, before, settled);
};

export const handleTurnIntent = (ctx: ShapesContext, intent: TurnIntent): readonly Op[] => {
  if (isPlacementStopped(ctx.state)) return NO_OPS;
  if (intent.kind === "confirm-draft") return confirmRound(ctx);
  const { turn } = applyTurnIntent(SHAPE_TURN_PLAN, ctx.state.turn, intent);
  return [ctx.setState({ ...ctx.state, turn })];
};

export const pickObstacle = (ctx: ShapesContext, picked: number): readonly Op[] => {
  const before: Position = { state: ctx.state, colors: paintRowsOf(ctx) };
  const resumed = resumeAfterPick(rulesOf(ctx), before, picked);
  return resumed === before ? NO_OPS : commitOps(ctx, before, resumed);
};

export const startNewGame = (ctx: ShapesContext): Op[] => [
  ctx.setState({
    ...emptyShapesState(),
    enforcement: ctx.state.enforcement,
    scoring: ctx.state.scoring,
    effectSetup: ctx.state.effectSetup,
  }),
  ...clearPaintCommands(ctx.read(tileColorPort)).map((command) =>
    ctx.command(tileColorPort, command),
  ),
];
