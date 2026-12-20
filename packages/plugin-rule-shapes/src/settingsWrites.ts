import { NO_OPS, type Op } from "@any-bingo/contract/op.ts";
import { numberInputOf, type InputValue } from "@any-bingo/contract/view.ts";
import { enforcementOfInput } from "@any-bingo/rule-kit/enforcement.ts";

import {
  effectsAvailableFor,
  withSameIconCells,
  withSameIconRounds,
  withShapeEffect,
  type EffectSetup,
} from "#/effects.ts";
import type { ShapesContext } from "#/intent.ts";
import { withResetScore, withShapePoints, withWinScore, type Scoring } from "#/scoring.ts";
import { boardCellCountOf } from "#/settingsView.ts";
import type { ShapeId } from "#/shapes.ts";

const withEffectSetup = (ctx: ShapesContext, effectSetup: EffectSetup | undefined): readonly Op[] =>
  effectSetup === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, effectSetup })];

const withScoring = (ctx: ShapesContext, scoring: Scoring | undefined): readonly Op[] =>
  scoring === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, scoring })];

export const setEnforcement = (ctx: ShapesContext, input: InputValue): readonly Op[] => {
  const enforcement = enforcementOfInput(input);
  return enforcement === undefined ? NO_OPS : [ctx.setState({ ...ctx.state, enforcement })];
};

export const setWinScore = (ctx: ShapesContext, input: InputValue): readonly Op[] => {
  const winScore = numberInputOf(input);
  return withScoring(
    ctx,
    winScore === undefined ? undefined : withWinScore(ctx.state.scoring, winScore),
  );
};

export const setResetScore = (ctx: ShapesContext, input: InputValue): readonly Op[] => {
  const resetScore = numberInputOf(input);
  return withScoring(
    ctx,
    resetScore === undefined ? undefined : withResetScore(ctx.state.scoring, resetScore),
  );
};

export const setShapePoints = (
  ctx: ShapesContext,
  shape: ShapeId,
  input: InputValue,
): readonly Op[] => {
  const points = numberInputOf(input);
  return withScoring(
    ctx,
    points === undefined ? undefined : withShapePoints(ctx.state.scoring, shape, points),
  );
};

export const setShapeEffect = (
  ctx: ShapesContext,
  shape: ShapeId,
  input: InputValue,
): readonly Op[] => {
  const index = numberInputOf(input);
  const effect = index === undefined ? undefined : effectsAvailableFor(shape)[index];
  return withEffectSetup(
    ctx,
    effect === undefined ? undefined : withShapeEffect(ctx.state.effectSetup, shape, effect),
  );
};

export const setSameIconRounds = (ctx: ShapesContext, input: InputValue): readonly Op[] => {
  const rounds = numberInputOf(input);
  return withEffectSetup(
    ctx,
    rounds === undefined ? undefined : withSameIconRounds(ctx.state.effectSetup, rounds),
  );
};

export const setSameIconCells = (ctx: ShapesContext, input: InputValue): readonly Op[] => {
  const cells = numberInputOf(input);
  return withEffectSetup(
    ctx,
    cells === undefined
      ? undefined
      : withSameIconCells(ctx.state.effectSetup, cells, boardCellCountOf(ctx)),
  );
};
