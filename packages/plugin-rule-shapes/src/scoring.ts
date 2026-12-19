import { refine, struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";

import type { ShapeId } from "#/shapes.ts";

export const WIN_SCORE_MIN = 2;

export const WIN_SCORE_MAX = 99;

export const RESET_SCORE_MIN = 1;

export const SHAPE_POINTS_MIN = 1;

export const SHAPE_POINTS_MAX = 9;

const winScoreCodec = uint({ min: WIN_SCORE_MIN, max: WIN_SCORE_MAX });

const resetScoreCodec = uint({ min: RESET_SCORE_MIN, max: WIN_SCORE_MAX - 1 });

const shapePointsCodec = uint({ min: SHAPE_POINTS_MIN, max: SHAPE_POINTS_MAX });

const pointsOfShapesCodec = struct({
  triple: shapePointsCodec,
  cube: shapePointsCodec,
  diamond: shapePointsCodec,
  plus: shapePointsCodec,
  line: shapePointsCodec,
  hold: shapePointsCodec,
} satisfies Record<ShapeId, typeof shapePointsCodec>);

export const scoringCodec = refine(
  struct({
    winScore: winScoreCodec,
    resetScore: resetScoreCodec,
    shapePoints: pointsOfShapesCodec,
  }),
  ({ winScore, resetScore }) => resetScore < winScore,
  "The reset score must be below the win score",
);

export type Scoring = Infer<typeof scoringCodec>;

/**
 * @example resetScoreHalfOf(15) // => 8
 */
export const resetScoreHalfOf = (winScore: number): number => Math.ceil(winScore / 2);

const DEFAULT_WIN_SCORE = 15;

export const DEFAULT_SCORING: Scoring = {
  winScore: DEFAULT_WIN_SCORE,
  resetScore: resetScoreHalfOf(DEFAULT_WIN_SCORE),
  shapePoints: {
    triple: 1,
    cube: 2,
    diamond: 2,
    plus: 3,
    line: 3,
    hold: 2,
  },
};

export const resetScoreMaxOf = ({ winScore }: Scoring): number => winScore - 1;

/**
 * @example withWinScore({ ...DEFAULT_SCORING, resetScore: 8 }, 5).resetScore // => 4
 */
export const withWinScore = (scoring: Scoring, winScore: number): Scoring => {
  const clamped = Math.min(Math.max(winScore, WIN_SCORE_MIN), WIN_SCORE_MAX);
  return {
    ...scoring,
    winScore: clamped,
    resetScore: Math.min(scoring.resetScore, clamped - 1),
  };
};

export const withResetScore = (scoring: Scoring, resetScore: number): Scoring => ({
  ...scoring,
  resetScore: Math.min(Math.max(resetScore, RESET_SCORE_MIN), resetScoreMaxOf(scoring)),
});

export const withShapePoints = (scoring: Scoring, shape: ShapeId, points: number): Scoring => ({
  ...scoring,
  shapePoints: {
    ...scoring.shapePoints,
    [shape]: Math.min(Math.max(points, SHAPE_POINTS_MIN), SHAPE_POINTS_MAX),
  },
});

export const pointsOfShape = ({ shapePoints }: Scoring, shape: ShapeId): number =>
  shapePoints[shape];
