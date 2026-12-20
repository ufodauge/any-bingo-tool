import type { Afterimage, TileContent, TileMark } from "@any-bingo/contract/appearance.ts";
import { paletteColorOrNone } from "@any-bingo/contract/color.ts";
import type { IconName } from "@any-bingo/contract/icon.ts";
import { rowOf, valueAt } from "@any-bingo/contract/keyed.ts";
import { NO_OPS, ALLOW, type Op } from "@any-bingo/contract/op.ts";
import { definePlugin, type ContextOf } from "@any-bingo/contract/plugin.ts";
import { commandFor } from "@any-bingo/contract/port.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import {
  representativeColorOf,
  teamNumbersOf,
  teamsPort,
  type TeamNumber,
} from "@any-bingo/contract/ports/teams.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import {
  numberInputOf,
  type FlowStep,
  type LogEntry,
  type ViewNode,
} from "@any-bingo/contract/view.ts";
import {
  denialMarkOf,
  enforcementOfInput,
  enforcementSetting,
  verdictOf,
} from "@any-bingo/rule-kit/enforcement.ts";
import { shownCellCountOf } from "@any-bingo/rule-kit/iconCells.ts";
import { boardOfTeam, teamColorRef, teamOfBoard } from "@any-bingo/rule-kit/ownership.ts";
import {
  applyTurnIntent,
  draftMarkAt,
  draftPreviewAt,
  type TurnIntent,
} from "@any-bingo/rule-kit/turn/controls.ts";
import {
  isDrafted,
  isDraftedAt,
  phaseOf,
  placementsLeftOf,
  toggleDraft,
} from "@any-bingo/rule-kit/turn/flow.ts";
import {
  clearPaintCommands,
  composeGuide,
  finishedTail,
  guideNode,
  turnFlow,
  type Guide,
  type Tail,
} from "@any-bingo/rule-kit/turn/guide.ts";
import { SHAPE_TURN_PLAN } from "@any-bingo/rule-kit/turn/plan.ts";
import type { DraftEntry } from "@any-bingo/rule-kit/turn/state.ts";

import {
  effectsAvailableFor,
  effectOfShape,
  isEffectInUse,
  SAME_ICON_ROUNDS_MAX,
  SAME_ICON_ROUNDS_MIN,
  withSameIconCells,
  withSameIconRounds,
  withShapeEffect,
  type EffectId,
  type EffectSetup,
} from "#/effects.ts";
import { SIDE_MIN } from "#/grid.ts";
import { shapesHandout } from "#/handout.ts";
import { shapesMessages } from "#/messages.ts";
import { grantResetRights } from "#/milestones.ts";
import { paintDiffCommands } from "#/paintDiff.ts";
import { sameIconOn, shownSameIconAt } from "#/sameIcon.ts";
import {
  resetScoreMaxOf,
  RESET_SCORE_MIN,
  SHAPE_POINTS_MAX,
  SHAPE_POINTS_MIN,
  WIN_SCORE_MAX,
  WIN_SCORE_MIN,
  withResetScore,
  withShapePoints,
  withWinScore,
  type Scoring,
} from "#/scoring.ts";
import { resumeAfterPick, settleRound, type Position, type Rules } from "#/settle.ts";
import { SHAPE_IDS, type ShapeId } from "#/shapes.ts";
import {
  isAwaitingPick,
  isFinished,
  emptyShapesState,
  freshSettlementsOf,
  keysOnBoard,
  LOG_VISIBLE,
  scoreOf,
  shapesStateDecl,
  type ShapesState,
} from "#/state.ts";

type ShapesIntent =
  | { readonly kind: "turn"; readonly intent: TurnIntent }
  | { readonly kind: "set-enforcement" }
  | { readonly kind: "set-win-score" }
  | { readonly kind: "set-reset-score" }
  | { readonly kind: "set-shape-points"; readonly shape: ShapeId }
  | { readonly kind: "set-shape-effect"; readonly shape: ShapeId }
  | { readonly kind: "set-same-icon-rounds" }
  | { readonly kind: "set-same-icon-cells" }
  | { readonly kind: "pick-obstacle" }
  | { readonly kind: "new-game" }
  | { readonly kind: "use-reset"; readonly boardIndex: number }
  | { readonly kind: "grant-reset"; readonly team: TeamNumber };

type ShapesShape = {
  readonly state: ShapesState;
  readonly intent: ShapesIntent;
  readonly ports: readonly [typeof tileColorPort];
};

type ShapesContext = ContextOf<ShapesShape>;

const SET_ENFORCEMENT: ShapesIntent = { kind: "set-enforcement" };

const SET_WIN_SCORE: ShapesIntent = { kind: "set-win-score" };

const SET_RESET_SCORE: ShapesIntent = { kind: "set-reset-score" };

const SET_SAME_ICON_ROUNDS: ShapesIntent = { kind: "set-same-icon-rounds" };

const SET_SAME_ICON_CELLS: ShapesIntent = { kind: "set-same-icon-cells" };

const PICK_OBSTACLE: ShapesIntent = { kind: "pick-obstacle" };

const NEW_GAME: ShapesIntent = { kind: "new-game" };

const wrapTurn = (intent: TurnIntent): ShapesIntent => ({ kind: "turn", intent });

const isPlacementStopped = (state: ShapesState): boolean =>
  isFinished(state) || isAwaitingPick(state);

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

const isUnpaintedAndFree = (ctx: ShapesContext, boardIndex: number, key: number): boolean =>
  valueAt(ctx.read(tileColorPort), boardIndex, key) === 0 &&
  !keysOnBoard(ctx.state.obstacles, boardIndex).includes(key);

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

const handleTurnIntent = (ctx: ShapesContext, intent: TurnIntent): readonly Op[] => {
  if (isPlacementStopped(ctx.state)) return NO_OPS;
  if (intent.kind === "confirm-draft") return confirmRound(ctx);
  const { turn } = applyTurnIntent(SHAPE_TURN_PLAN, ctx.state.turn, intent);
  return [ctx.setState({ ...ctx.state, turn })];
};

const pickObstacle = (ctx: ShapesContext, picked: number): readonly Op[] => {
  const before: Position = { state: ctx.state, colors: paintRowsOf(ctx) };
  const resumed = resumeAfterPick(rulesOf(ctx), before, picked);
  return resumed === before ? NO_OPS : commitOps(ctx, before, resumed);
};

const spendResetRight = (ctx: ShapesContext, boardIndex: number): readonly Op[] => {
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

const grantReset = (ctx: ShapesContext, team: TeamNumber): readonly Op[] =>
  ctx.state.reset.status === "awaiting-gm"
    ? [ctx.setState(grantResetRights(ctx.state, team, teamNumbersOf(ctx.read(teamsPort))))]
    : NO_OPS;

const isPlacementOpen = (ctx: ShapesContext): boolean =>
  !isPlacementStopped(ctx.state) && phaseOf(SHAPE_TURN_PLAN, ctx.state.turn).kind === "placing";

const isPlacementCandidate = (ctx: ShapesContext, boardIndex: number, key: number): boolean =>
  isPlacementOpen(ctx) &&
  isUnpaintedAndFree(ctx, boardIndex, key) &&
  !isDraftedAt(ctx.state.turn, boardIndex, key) &&
  placementsLeftOf(SHAPE_TURN_PLAN, ctx.state.turn, ctx.read(teamsPort), teamOfBoard(boardIndex)) >
    0;

const isPickCandidate = (ctx: ShapesContext, boardIndex: number, key: number): boolean => {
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

const resetNodes = (ctx: ShapesContext, boardIndex: number): ViewNode<ShapesIntent>[] => {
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

const guideOf = (ctx: ShapesContext): Guide<ShapesIntent> =>
  composeGuide(
    turnFlow({
      plan: SHAPE_TURN_PLAN,
      turn: ctx.state.turn,
      teams: ctx.read(teamsPort),
      wrap: wrapTurn,
    }),
    tailOf(ctx),
  );

const SHAPE_ICONS: Readonly<Record<ShapeId, IconName>> = {
  triple: "dot",
  cube: "square",
  diamond: "hexagon",
  plus: "plus",
  line: "minus",
  hold: "shield-check",
};

const scoringSettingsOf = (scoring: Scoring): ViewNode<ShapesIntent>[] => [
  {
    kind: "number",
    icon: "trophy",
    label: shapesMessages.winScore,
    value: scoring.winScore,
    min: WIN_SCORE_MIN,
    max: WIN_SCORE_MAX,
    intent: SET_WIN_SCORE,
  },
  {
    kind: "number",
    icon: "shuffle",
    label: shapesMessages.resetScore,
    value: scoring.resetScore,
    min: RESET_SCORE_MIN,
    max: resetScoreMaxOf(scoring),
    intent: SET_RESET_SCORE,
  },
  {
    kind: "disclosure",
    icon: "shapes",
    label: shapesMessages.shapePoints,
    children: SHAPE_IDS.map((shape) => ({
      kind: "number",
      icon: SHAPE_ICONS[shape],
      label: shapesMessages.shapeNames[shape],
      value: scoring.shapePoints[shape],
      min: SHAPE_POINTS_MIN,
      max: SHAPE_POINTS_MAX,
      intent: { kind: "set-shape-points", shape },
    })),
  },
];

const EFFECT_ICONS: Readonly<Record<EffectId, IconName>> = {
  none: "ban",
  "pick-obstacle": "mouse-pointer-click",
  "clear-obstacles": "eraser",
  "place-obstacle": "brick-wall",
  "take-random": "dices",
  invincible: "shield-check",
  "same-icon": "replace",
};

const boardCellCountOf = (ctx: ShapesContext): number => {
  const { size } = ctx.read(boardPort);
  return size * size;
};

const effectSettingsOf = (setup: EffectSetup, cellCount: number): ViewNode<ShapesIntent>[] => [
  {
    kind: "disclosure",
    icon: "puzzle",
    label: shapesMessages.shapeEffects,
    children: [
      ...SHAPE_IDS.map((shape): ViewNode<ShapesIntent> => ({
        kind: "segmented",
        icon: SHAPE_ICONS[shape],
        label: shapesMessages.shapeNames[shape],
        options: effectsAvailableFor(shape).map((effect) => ({
          icon: EFFECT_ICONS[effect],
          label: shapesMessages.effectNames[effect],
        })),
        selected: effectsAvailableFor(shape).indexOf(effectOfShape(setup, shape)),
        intent: { kind: "set-shape-effect", shape },
      })),
      ...(isEffectInUse(setup, "same-icon")
        ? [
            {
              kind: "number",
              icon: EFFECT_ICONS["same-icon"],
              label: shapesMessages.sameIconRounds,
              value: setup.sameIconRounds,
              min: SAME_ICON_ROUNDS_MIN,
              max: SAME_ICON_ROUNDS_MAX,
              intent: SET_SAME_ICON_ROUNDS,
            } satisfies ViewNode<ShapesIntent>,
            {
              kind: "number",
              icon: EFFECT_ICONS["same-icon"],
              label: shapesMessages.sameIconCells,
              value: shownCellCountOf(setup.sameIconCells, cellCount),
              min: 1,
              max: cellCount,
              intent: SET_SAME_ICON_CELLS,
            } satisfies ViewNode<ShapesIntent>,
          ]
        : []),
    ],
  },
];

const withEffectSetup = (ctx: ShapesContext, effectSetup: EffectSetup | undefined): readonly Op[] =>
  effectSetup === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, effectSetup })];

const withScoring = (ctx: ShapesContext, scoring: Scoring | undefined): readonly Op[] =>
  scoring === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, scoring })];

const startNewGame = (ctx: ShapesContext): Op[] => [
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

const sameIconCounterOf = (ctx: ShapesContext, team: TeamNumber): ViewNode<ShapesIntent>[] => {
  const sameIcon = sameIconOn(ctx.state, boardOfTeam(team));
  return sameIcon === undefined
    ? []
    : [{ kind: "counter", label: shapesMessages.sameIconLeft, value: sameIcon.roundsLeft }];
};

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
  decorateTile: (ctx, { boardIndex, tile }) => {
    const marks = tileMarksOf(ctx, boardIndex, tile.key);
    const preview = draftPreviewAt(ctx.state.turn, ctx.read(teamsPort), boardIndex, tile.key);
    const afterimage = afterimageAt(ctx, boardIndex, tile.key);
    const sameIcon = shownSameIconAt(
      ctx.state,
      boardIndex,
      tile.key,
      ctx.read(iconsPort).items.length,
    );
    const content: TileContent | undefined =
      sameIcon === undefined ? undefined : { kind: "resource", index: sameIcon };
    return marks.length === 0 &&
      preview === undefined &&
      afterimage === undefined &&
      content === undefined
      ? undefined
      : { marks, preview, afterimage, content };
  },
  tools: [
    {
      id: "place",
      label: shapesMessages.placeTool,
      icon: "square-plus",
      listensTo: ["tile"],
      onlyWhenOwnSlotActive: true,
      defaultWhenOwnSlotActive: true,
      click: (ctx, target) => {
        if (target.kind !== "tile" || isPlacementStopped(ctx.state)) return NO_OPS;
        const entry = {
          team: teamOfBoard(target.boardIndex),
          boardIndex: target.boardIndex,
          key: target.key,
        };
        const { turn } = ctx.state;
        const placeable =
          isDrafted(turn, entry) || isUnpaintedAndFree(ctx, target.boardIndex, target.key);
        const next = placeable
          ? toggleDraft(SHAPE_TURN_PLAN, turn, ctx.read(teamsPort), entry)
          : turn;
        return next === turn ? NO_OPS : [ctx.setState({ ...ctx.state, turn: next })];
      },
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
    boardHeader: (ctx, boardIndex) => resetNodes(ctx, boardIndex),
    teamColumn: (ctx, teamIndex) => {
      const team = teamIndex + 1;
      return [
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
    },
    settings: (ctx) => [
      enforcementSetting(ctx.state.enforcement, SET_ENFORCEMENT),
      ...scoringSettingsOf(ctx.state.scoring),
      ...effectSettingsOf(ctx.state.effectSetup, boardCellCountOf(ctx)),
    ],
    prompt: (ctx) => {
      const { pending } = ctx.state;
      if (pending === undefined) return undefined;
      const boardIndex = boardOfTeam(pending.team);
      return {
        kind: "pick-tile",
        label: shapesMessages.pickObstacle,
        boardIndex,
        candidates: [...keysOnBoard(ctx.state.obstacles, boardIndex)],
        intent: PICK_OBSTACLE,
      };
    },
  },
  handleIntent: (ctx, intent, input) => {
    switch (intent.kind) {
      case "turn":
        return handleTurnIntent(ctx, intent.intent);
      case "set-enforcement": {
        const enforcement = enforcementOfInput(input);
        return enforcement === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, enforcement })];
      }
      case "set-win-score": {
        const winScore = numberInputOf(input);
        return withScoring(
          ctx,
          winScore === undefined ? undefined : withWinScore(ctx.state.scoring, winScore),
        );
      }
      case "set-reset-score": {
        const resetScore = numberInputOf(input);
        return withScoring(
          ctx,
          resetScore === undefined ? undefined : withResetScore(ctx.state.scoring, resetScore),
        );
      }
      case "set-shape-points": {
        const points = numberInputOf(input);
        return withScoring(
          ctx,
          points === undefined
            ? undefined
            : withShapePoints(ctx.state.scoring, intent.shape, points),
        );
      }
      case "set-shape-effect": {
        const index = numberInputOf(input);
        const effect = index === undefined ? undefined : effectsAvailableFor(intent.shape)[index];
        return withEffectSetup(
          ctx,
          effect === undefined
            ? undefined
            : withShapeEffect(ctx.state.effectSetup, intent.shape, effect),
        );
      }
      case "set-same-icon-rounds": {
        const rounds = numberInputOf(input);
        return withEffectSetup(
          ctx,
          rounds === undefined ? undefined : withSameIconRounds(ctx.state.effectSetup, rounds),
        );
      }
      case "set-same-icon-cells": {
        const cells = numberInputOf(input);
        return withEffectSetup(
          ctx,
          cells === undefined
            ? undefined
            : withSameIconCells(ctx.state.effectSetup, cells, boardCellCountOf(ctx)),
        );
      }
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
