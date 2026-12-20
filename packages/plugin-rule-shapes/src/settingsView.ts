import type { IconName } from "@any-bingo/contract/icon.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";

import {
  effectsAvailableFor,
  effectOfShape,
  isEffectInUse,
  SAME_ICON_ROUNDS_MAX,
  SAME_ICON_ROUNDS_MIN,
  type EffectId,
  type EffectSetup,
} from "#/effects.ts";
import { shownCellCountOf } from "#/iconCells.ts";
import {
  SET_RESET_SCORE,
  SET_SAME_ICON_CELLS,
  SET_SAME_ICON_ROUNDS,
  SET_WIN_SCORE,
  type ShapesContext,
  type ShapesIntent,
} from "#/intent.ts";
import { shapesMessages } from "#/messages.ts";
import {
  resetScoreMaxOf,
  RESET_SCORE_MIN,
  SHAPE_POINTS_MAX,
  SHAPE_POINTS_MIN,
  WIN_SCORE_MAX,
  WIN_SCORE_MIN,
  type Scoring,
} from "#/scoring.ts";
import { SHAPE_IDS, type ShapeId } from "#/shapes.ts";

const SHAPE_ICONS: Readonly<Record<ShapeId, IconName>> = {
  triple: "dot",
  cube: "square",
  diamond: "hexagon",
  plus: "plus",
  line: "minus",
  hold: "shield-check",
};

const EFFECT_ICONS: Readonly<Record<EffectId, IconName>> = {
  none: "ban",
  "pick-obstacle": "mouse-pointer-click",
  "clear-obstacles": "eraser",
  "place-obstacle": "brick-wall",
  "take-random": "dices",
  invincible: "shield-check",
  "same-icon": "replace",
};

export const boardCellCountOf = (ctx: ShapesContext): number => {
  const { size } = ctx.read(boardPort);
  return size * size;
};

const ruleScoreSettingsOf = (
  enforcement: ViewNode<ShapesIntent>,
  scoring: Scoring,
): ViewNode<ShapesIntent> => ({
  kind: "group",
  arrangement: "wrap",
  children: [
    enforcement,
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
  ],
});

const shapeRowOf = (
  shape: ShapeId,
  scoring: Scoring,
  setup: EffectSetup,
): ViewNode<ShapesIntent> => {
  const shapeName = shapesMessages.shapeNames[shape];
  const effects = effectsAvailableFor(shape);
  return {
    kind: "group",
    label: shapeName,
    arrangement: "row",
    children: [
      {
        kind: "number",
        icon: SHAPE_ICONS[shape],
        label: shapesMessages.shapePointsOf(shapeName),
        value: scoring.shapePoints[shape],
        min: SHAPE_POINTS_MIN,
        max: SHAPE_POINTS_MAX,
        intent: { kind: "set-shape-points", shape },
      },
      {
        kind: "segmented",
        label: shapesMessages.shapeEffectOf(shapeName),
        options: effects.map((effect) => ({
          icon: EFFECT_ICONS[effect],
          label: shapesMessages.effectNames[effect],
        })),
        selected: effects.indexOf(effectOfShape(setup, shape)),
        intent: { kind: "set-shape-effect", shape },
      },
    ],
  };
};

const sameIconSettingsOf = (setup: EffectSetup, cellCount: number): ViewNode<ShapesIntent> => ({
  kind: "group",
  arrangement: "wrap",
  children: [
    {
      kind: "number",
      icon: EFFECT_ICONS["same-icon"],
      label: shapesMessages.sameIconRounds,
      value: setup.sameIconRounds,
      min: SAME_ICON_ROUNDS_MIN,
      max: SAME_ICON_ROUNDS_MAX,
      intent: SET_SAME_ICON_ROUNDS,
    },
    {
      kind: "number",
      icon: "hash",
      label: shapesMessages.sameIconCells,
      value: shownCellCountOf(setup.sameIconCells, cellCount),
      min: 1,
      max: cellCount,
      intent: SET_SAME_ICON_CELLS,
    },
  ],
});

export const shapesSettingsOf = (
  enforcement: ViewNode<ShapesIntent>,
  scoring: Scoring,
  setup: EffectSetup,
  cellCount: number,
): ViewNode<ShapesIntent>[] => [
  ruleScoreSettingsOf(enforcement, scoring),
  {
    kind: "disclosure",
    icon: "shapes",
    label: shapesMessages.shapes,
    children: [
      {
        kind: "group",
        arrangement: "table",
        children: SHAPE_IDS.map((shape) => shapeRowOf(shape, scoring, setup)),
      },
      ...(isEffectInUse(setup, "same-icon") ? [sameIconSettingsOf(setup, cellCount)] : []),
    ],
  },
];
