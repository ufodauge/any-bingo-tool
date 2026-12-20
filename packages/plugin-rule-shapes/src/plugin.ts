import { ALLOW, NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin } from "@any-bingo/contract/plugin.ts";
import { commandFor } from "@any-bingo/contract/port.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { numberInputOf } from "@any-bingo/contract/view.ts";
import { enforcementSetting, verdictOf } from "@any-bingo/rule-kit/enforcement.ts";
import { guideNode } from "@any-bingo/rule-kit/turn/guide.ts";

import { teamColumnOf } from "#/column.ts";
import { SIDE_MIN } from "#/grid.ts";
import { guideOf, pickPromptOf } from "#/guide.ts";
import { shapesHandout } from "#/handout.ts";
import { SET_ENFORCEMENT, type ShapesShape } from "#/intent.ts";
import { tileDecorationOf } from "#/marks.ts";
import { shapesMessages } from "#/messages.ts";
import { toggleDraftOnClick } from "#/placement.ts";
import { grantReset, resetNodes, spendResetRight } from "#/resets.ts";
import { handleTurnIntent, pickObstacle, startNewGame } from "#/round.ts";
import { boardCellCountOf, effectSettingsOf, scoringSettingsOf } from "#/settingsView.ts";
import {
  setEnforcement,
  setResetScore,
  setSameIconCells,
  setSameIconRounds,
  setShapeEffect,
  setShapePoints,
  setWinScore,
} from "#/settingsWrites.ts";
import { keysOnBoard, shapesStateDecl } from "#/state.ts";

export const shapesPlugin = definePlugin<ShapesShape>({
  id: "rule-shapes",
  tag: 32,
  label: shapesMessages.label,
  icon: "shapes",
  slot: "rule",
  conditions: [
    { kind: "board-count", equals: 2 },
    { kind: "unit-cells" },
    { kind: "board-size-at-least", min: SIDE_MIN },
    { kind: "team-count", equals: 2 },
    { kind: "per-board-seed" },
  ],
  state: shapesStateDecl,
  allows: ["conceal", "score", "tile-move"],
  consumes: [tileColorPort],
  layer: "content",
  decorateTile: (ctx, { boardIndex, tile }) => tileDecorationOf(ctx, boardIndex, tile.key),
  tools: [
    {
      id: "place",
      label: shapesMessages.placeTool,
      icon: "square-plus",
      listensTo: ["tile"],
      onlyWhenOwnSlotActive: true,
      defaultWhenOwnSlotActive: true,
      click: toggleDraftOnClick,
    },
  ],
  views: {
    guide: (ctx) => [guideNode(guideOf(ctx))],
    handout: (ctx) =>
      shapesHandout({
        label: shapesMessages.label,
        size: ctx.read(boardPort).size,
        teams: ctx.read(teamsPort),
        guide: guideOf(ctx),
        enforcement: ctx.state.enforcement,
        scoring: ctx.state.scoring,
        effectSetup: ctx.state.effectSetup,
      }),
    boardHeader: resetNodes,
    teamColumn: (ctx, teamIndex) => teamColumnOf(ctx, teamIndex + 1),
    settings: (ctx) => [
      enforcementSetting(ctx.state.enforcement, SET_ENFORCEMENT),
      ...scoringSettingsOf(ctx.state.scoring),
      ...effectSettingsOf(ctx.state.effectSetup, boardCellCountOf(ctx)),
    ],
    prompt: pickPromptOf,
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "turn":
        return handleTurnIntent(ctx, intent.intent);
      case "set-enforcement":
        return setEnforcement(ctx, input);
      case "set-win-score":
        return setWinScore(ctx, input);
      case "set-reset-score":
        return setResetScore(ctx, input);
      case "set-shape-points":
        return setShapePoints(ctx, intent.shape, input);
      case "set-shape-effect":
        return setShapeEffect(ctx, intent.shape, input);
      case "set-same-icon-rounds":
        return setSameIconRounds(ctx, input);
      case "set-same-icon-cells":
        return setSameIconCells(ctx, input);
      case "pick-obstacle": {
        const picked = numberInputOf(input);
        return picked === undefined ? NO_OPS : pickObstacle(ctx, picked);
      }
      case "new-game":
        return startNewGame(ctx);
      case "use-reset":
        return spendResetRight(ctx, intent.boardIndex);
      case "grant-reset":
        return grantReset(ctx, intent.team);
    }
  },
  judge: (ctx, command) => {
    const paint = commandFor(tileColorPort, command);
    if (paint === undefined || paint.kind !== "paint" || paint.color === 0) return ALLOW;
    const obstacles = keysOnBoard(ctx.state.obstacles, paint.boardIndex);
    return verdictOf(ctx.state.enforcement, !paint.keys.some((key) => obstacles.includes(key)));
  },
});
