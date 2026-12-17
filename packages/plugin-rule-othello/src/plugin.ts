import type { TileMark } from "@any-bingo/contract/appearance.ts";
import { valueAt } from "@any-bingo/contract/keyed.ts";
import { ALLOW, NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { commandFor } from "@any-bingo/contract/port.ts";
import { boardPort, isUnitCellBoard, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { NO_TEAM, teamsPort, type TeamNumber } from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { flippedTileKeys } from "@any-bingo/rule-kit/board/flanking.ts";
import {
  enforcementOfInput,
  enforcementSetting,
  denialMarkOf,
  verdictOf,
} from "@any-bingo/rule-kit/enforcement.ts";
import { teamOfTile } from "@any-bingo/rule-kit/ownership.ts";
import {
  applyTurnIntent,
  draftMarkAt,
  draftPreviewAt,
  idleMarkOf,
  paintCommandsOf,
  type TurnIntent,
} from "@any-bingo/rule-kit/turn/controls.ts";
import {
  isDrafted,
  isFirstRound,
  phaseOf,
  placementsLeftOf,
  teamOfRole,
  toggleDraft,
} from "@any-bingo/rule-kit/turn/flow.ts";
import {
  clearPaintCommands,
  composeGuide,
  finishedTail,
  guideNode,
  turnFlow,
  type Guide,
} from "@any-bingo/rule-kit/turn/guide.ts";
import { OTHELLO_TURN_PLAN } from "@any-bingo/rule-kit/turn/plan.ts";
import type { DraftEntry } from "@any-bingo/rule-kit/turn/state.ts";

import { othelloHandout } from "#/handout.ts";
import { othelloMessages } from "#/messages.ts";
import { isPlaceable, placeableKeysOf, type PlacementBoard } from "#/placement.ts";
import { othelloState, type OthelloState } from "#/state.ts";

const BOARD_INDEX = 0;
const BOARD_SIZES = [5, 7, 9];
const NO_PAINT = 0;

type OthelloIntent =
  | TurnIntent
  | { readonly kind: "choose-enforcement" }
  | { readonly kind: "new-game" };

const CHOOSE_ENFORCEMENT: OthelloIntent = { kind: "choose-enforcement" };

const NEW_GAME: OthelloIntent = { kind: "new-game" };

type OthelloShape = {
  readonly state: OthelloState;
  readonly intent: OthelloIntent;
  readonly ports: readonly [typeof tileColorPort];
};

type OthelloContext = ContextOf<OthelloShape>;

const placementBoardOf = (ctx: OthelloContext): PlacementBoard | undefined => {
  const facts = ctx.read(boardPort).boards[BOARD_INDEX];
  if (facts === undefined) return undefined;
  const paint = ctx.read(tileColorPort);
  return {
    topology: topologyOf(facts),
    isPainted: (key) => valueAt(paint, BOARD_INDEX, key) !== NO_PAINT,
    isFirstRound: isFirstRound(ctx.state.turn),
  };
};

const placingTeamOf = (ctx: OthelloContext): TeamNumber => {
  const phase = phaseOf(OTHELLO_TURN_PLAN, ctx.state.turn);
  const role = phase.kind === "placing" ? phase.stage[0]?.role : undefined;
  return role === undefined ? NO_TEAM : teamOfRole(ctx.state.turn, ctx.read(teamsPort), role);
};

const hasBigTiles = (ctx: OthelloContext): boolean => {
  const board = ctx.read(boardPort).boards[BOARD_INDEX];
  return board !== undefined && !isUnitCellBoard(board);
};

const hasNoPlacementsLeft = (ctx: OthelloContext): boolean => {
  const board = placementBoardOf(ctx);
  return board !== undefined && placeableKeysOf(board).length === 0;
};

const flippedEntriesOf = (ctx: OthelloContext, confirmed: readonly DraftEntry[]): DraftEntry[] => {
  const board = placementBoardOf(ctx);
  const mover = confirmed[0]?.team;
  if (board === undefined || mover === undefined) return [];
  const paint = ctx.read(tileColorPort);
  const teams = ctx.read(teamsPort);
  return flippedTileKeys({
    topology: board.topology,
    teamOfTile: (key) => teamOfTile(paint, teams, BOARD_INDEX, key),
    placed: confirmed.map(({ key }) => key),
    mover,
  }).map((key) => ({ team: mover, boardIndex: BOARD_INDEX, key }));
};

const confirmTurnIntent = (ctx: OthelloContext, intent: TurnIntent): Op[] => {
  const { turn, confirmed } = applyTurnIntent(OTHELLO_TURN_PLAN, ctx.state.turn, intent);
  const painted = [...confirmed, ...flippedEntriesOf(ctx, confirmed)];
  return [
    ctx.setState({ ...ctx.state, turn }),
    ...paintCommandsOf(painted, ctx.read(teamsPort)).map((command) =>
      ctx.command(tileColorPort, command),
    ),
  ];
};

const startNewGame = (ctx: OthelloContext): Op[] => [
  ctx.setState({ ...othelloState.empty(), enforcement: ctx.state.enforcement }),
  ...clearPaintCommands(ctx.read(tileColorPort)).map((command) =>
    ctx.command(tileColorPort, command),
  ),
];

const hasPlacementsLeft = (ctx: OthelloContext): boolean =>
  placementsLeftOf(OTHELLO_TURN_PLAN, ctx.state.turn, ctx.read(teamsPort), placingTeamOf(ctx)) > 0;

const placementMarksAt = (ctx: OthelloContext, key: number): TileMark[] => {
  const board = placementBoardOf(ctx);
  const isPlacing = phaseOf(OTHELLO_TURN_PLAN, ctx.state.turn).kind === "placing";
  if (!isPlacing || board === undefined || board.isPainted(key)) return [];
  if (!isPlaceable(board, key)) return [denialMarkOf(ctx.state.enforcement)];
  const isDraft = isDrafted(ctx.state.turn, {
    team: placingTeamOf(ctx),
    boardIndex: BOARD_INDEX,
    key,
  });
  return hasPlacementsLeft(ctx) && !isDraft ? ["candidate"] : [];
};

const tileMarksOf = (ctx: OthelloContext, key: number): TileMark[] => {
  const draft = draftMarkAt(ctx.state.turn, BOARD_INDEX, key);
  const idle = hasNoPlacementsLeft(ctx) ? "idle" : idleMarkOf(OTHELLO_TURN_PLAN, ctx.state.turn);
  return [
    ...(draft === undefined ? [] : [draft]),
    ...placementMarksAt(ctx, key),
    ...(idle === undefined ? [] : [idle]),
  ];
};

const guideOf = (ctx: OthelloContext): Guide<OthelloIntent> =>
  composeGuide(
    turnFlow({
      plan: OTHELLO_TURN_PLAN,
      turn: ctx.state.turn,
      teams: ctx.read(teamsPort),
      wrap: (intent): OthelloIntent => intent,
    }),
    [
      finishedTail({
        label: othelloMessages.noPlacementsLeft,
        reached: hasNoPlacementsLeft(ctx),
        newGame: NEW_GAME,
      }),
    ],
  );

export const othelloPlugin = definePlugin<OthelloShape>({
  id: "rule-othello",
  tag: 31,
  label: othelloMessages.label,
  icon: "replace",
  slot: "rule",
  conditions: [
    { kind: "board-count", equals: 1 },
    { kind: "board-size", oneOf: BOARD_SIZES },
    { kind: "team-count", equals: 2 },
  ],
  state: othelloState,
  consumes: [tileColorPort],
  layer: "mark",
  decorateTile: (ctx, { boardIndex, tile }) => {
    if (boardIndex !== BOARD_INDEX) return undefined;
    const marks = tileMarksOf(ctx, tile.key);
    const preview = draftPreviewAt(ctx.state.turn, ctx.read(teamsPort), boardIndex, tile.key);
    return marks.length === 0 && preview === undefined ? undefined : { marks, preview };
  },
  tools: [
    {
      id: "place",
      label: othelloMessages.placeTool,
      icon: "square-plus",
      listensTo: ["tile"],
      onlyWhenOwnSlotActive: true,
      defaultWhenOwnSlotActive: true,
      click: (ctx, target) => {
        const team = placingTeamOf(ctx);
        const board = placementBoardOf(ctx);
        if (target.kind !== "tile" || target.boardIndex !== BOARD_INDEX) return NO_OPS;
        if (team === NO_TEAM || board === undefined) return NO_OPS;
        const entry: DraftEntry = { team, boardIndex: BOARD_INDEX, key: target.key };
        const refused =
          !isDrafted(ctx.state.turn, entry) &&
          ctx.state.enforcement === "block" &&
          !isPlaceable(board, entry.key);
        if (refused) return NO_OPS;
        const turn = toggleDraft(OTHELLO_TURN_PLAN, ctx.state.turn, ctx.read(teamsPort), entry);
        return turn === ctx.state.turn ? NO_OPS : [ctx.setState({ ...ctx.state, turn })];
      },
    },
  ],
  views: {
    guide: (ctx) => [guideNode(guideOf(ctx))],
    handout: (ctx) => {
      const boards = ctx.read(boardPort);
      return othelloHandout({
        label: othelloMessages.label,
        size: boards.size,
        sizes: BOARD_SIZES,
        teams: ctx.read(teamsPort),
        guide: guideOf(ctx),
        enforcement: ctx.state.enforcement,
        hasBigTiles: hasBigTiles(ctx),
      });
    },
    settings: {
      group: "rule",
      render: (ctx) => [enforcementSetting(ctx.state.enforcement, CHOOSE_ENFORCEMENT)],
    },
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "choose-enforcement": {
        const enforcement = enforcementOfInput(input);
        return enforcement === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, enforcement })];
      }
      case "new-game":
        return startNewGame(ctx);
      case "declare-winner":
      case "confirm-draft":
        return confirmTurnIntent(ctx, intent);
    }
  },
  judge: (ctx, envelope) => {
    const command = commandFor(tileColorPort, envelope);
    const board = placementBoardOf(ctx);
    if (envelope.origin === othelloPlugin.id) return ALLOW;
    if (command?.kind !== "paint" || command.boardIndex !== BOARD_INDEX) return ALLOW;
    if (command.color === NO_PAINT || board === undefined) return ALLOW;
    const refused = command.keys.some((key) => !board.isPainted(key) && !isPlaceable(board, key));
    return verdictOf(ctx.state.enforcement, !refused);
  },
});
