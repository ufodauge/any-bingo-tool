import {
  bool,
  enumOf,
  list,
  optional,
  struct,
  uint,
  type Infer,
} from "@any-bingo/contract/codec/codec.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX, TEAM_COUNT_MAX } from "@any-bingo/contract/limits.ts";
import { type SharedStateDecl } from "@any-bingo/contract/state.ts";
import { enforcementCodec, DEFAULT_ENFORCEMENT } from "@any-bingo/rule-kit/enforcement.ts";
import { emptyTurnState, turnStateCodec } from "@any-bingo/rule-kit/turn/state.ts";

import { DEFAULT_EFFECT_SETUP, effectSetupCodec } from "#/effects.ts";
import { sameIconCodec } from "#/sameIcon.ts";
import { DEFAULT_SCORING, scoringCodec } from "#/scoring.ts";
import { SHAPE_IDS } from "#/shapes.ts";

export const SCORE_MAX = 999;

export const LOG_MAX = 12;

export const LOG_VISIBLE = 3;

export const BATCH_MODULO = 100;

const teamCodec = uint({ min: 1, max: TEAM_COUNT_MAX });

const keyListCodec = list(uint({ max: MARK_CELLS_MAX - 1 }), { max: MARK_CELLS_MAX });

const keyListsPerBoardCodec = list(keyListCodec, { max: BOARD_COUNT_MAX });

const effectsCodec = struct({
  picksLeft: uint({ max: MARK_CELLS_MAX }),
  clearsObstacles: bool,
  obstacleCenters: keyListCodec,
  randomTakes: uint({ max: MARK_CELLS_MAX }),
  sameIcon: bool,
});

const pendingCodec = struct({
  team: teamCodec,
  effects: effectsCodec,
  waiting: list(teamCodec, { max: TEAM_COUNT_MAX }),
});

const settlementCodec = struct({
  batch: uint({ max: BATCH_MODULO - 1 }),
  team: teamCodec,
  shape: enumOf(SHAPE_IDS),
  points: uint({ max: SCORE_MAX }),
  consumed: keyListCodec,
});

const RESET_STATUSES = ["dormant", "awaiting-gm", "granted"] as const;

const resetCodec = struct({
  status: enumOf(RESET_STATUSES),
  holder: uint({ max: TEAM_COUNT_MAX }),
  rights: list(uint({ max: 1 }), { max: BOARD_COUNT_MAX }),
});

export const shapesStateCodec = struct({
  turn: turnStateCodec,
  enforcement: enforcementCodec,
  scoring: scoringCodec,
  effectSetup: effectSetupCodec,
  scores: list(uint({ max: SCORE_MAX }), { max: TEAM_COUNT_MAX }),
  obstacles: keyListsPerBoardCodec,
  invincible: keyListsPerBoardCodec,
  sameIcons: list(sameIconCodec, { max: BOARD_COUNT_MAX }),
  reset: resetCodec,
  champion: uint({ max: TEAM_COUNT_MAX }),
  pending: optional(pendingCodec),
  batch: uint({ max: BATCH_MODULO - 1 }),
  log: list(settlementCodec, { max: LOG_MAX }),
});

export type ShapesState = Infer<typeof shapesStateCodec>;

export type Effects = Infer<typeof effectsCodec>;

export type Settlement = Infer<typeof settlementCodec>;

export type Pending = NonNullable<ShapesState["pending"]>;

export type ResetState = ShapesState["reset"];

export const NO_EFFECTS: Effects = {
  picksLeft: 0,
  clearsObstacles: false,
  obstacleCenters: [],
  randomTakes: 0,
  sameIcon: false,
};

export const emptyShapesState = (): ShapesState => ({
  turn: emptyTurnState(),
  enforcement: DEFAULT_ENFORCEMENT,
  scoring: DEFAULT_SCORING,
  effectSetup: DEFAULT_EFFECT_SETUP,
  scores: [],
  obstacles: [],
  invincible: [],
  sameIcons: [],
  reset: { status: "dormant", holder: 0, rights: [] },
  champion: 0,
  pending: undefined,
  batch: 0,
  log: [],
});

export const keysOnBoard = (
  lists: readonly (readonly number[])[],
  boardIndex: number,
): readonly number[] => lists[boardIndex] ?? [];

export const withKeysOnBoard = (
  lists: readonly (readonly number[])[],
  boardIndex: number,
  keys: readonly number[],
): number[][] =>
  Array.from({ length: Math.max(lists.length, boardIndex + 1) }, (_, i) =>
    i === boardIndex ? [...new Set(keys)].toSorted((a, b) => a - b) : [...(lists[i] ?? [])],
  );

export const scoreOf = (state: ShapesState, team: number): number => state.scores[team - 1] ?? 0;

export const withScore = (state: ShapesState, team: number, score: number): ShapesState => ({
  ...state,
  scores: Array.from({ length: Math.max(state.scores.length, team) }, (_, i) =>
    i === team - 1 ? score : (state.scores[i] ?? 0),
  ),
});

export const withNextBatch = (state: ShapesState): ShapesState => ({
  ...state,
  batch: (state.batch + 1) % BATCH_MODULO,
});

export const withSettlements = (
  state: ShapesState,
  settlements: readonly Omit<Settlement, "batch">[],
): ShapesState => ({
  ...state,
  log: [
    ...state.log,
    ...settlements.map((settlement) => ({ ...settlement, batch: state.batch })),
  ].slice(-LOG_MAX),
});

export const freshSettlementsOf = (state: ShapesState): readonly Settlement[] =>
  state.log.filter(({ batch }) => batch === state.batch);

export const isAwaitingPick = (state: ShapesState): boolean => state.pending !== undefined;

export const isFinished = (state: ShapesState): boolean => state.champion !== 0;

export const shapesStateDecl: SharedStateDecl<ShapesState> = {
  codec: shapesStateCodec,
  lifetime: "round",
  empty: emptyShapesState,
  reset: (state, scope) =>
    scope.kind === "all"
      ? emptyShapesState()
      : {
          ...state,
          obstacles: withKeysOnBoard(state.obstacles, scope.index, []),
          invincible: withKeysOnBoard(state.invincible, scope.index, []),
          turn: {
            ...state.turn,
            draft: state.turn.draft.filter(({ boardIndex }) => boardIndex !== scope.index),
          },
        },
};
