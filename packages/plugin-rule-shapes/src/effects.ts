import { enumOf, refine, struct, uint, type Infer } from "@any-bingo/contract/codec/codec.ts";
import { MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import { storedCellCountOf } from "@any-bingo/rule-kit/iconCells.ts";

import { hasCenter, SHAPE_IDS, type ShapeId } from "#/shapes.ts";

export const EFFECT_IDS = [
  "none",
  "pick-obstacle",
  "clear-obstacles",
  "place-obstacle",
  "take-random",
  "invincible",
  "same-icon",
] as const;

export type EffectId = (typeof EFFECT_IDS)[number];

export const SAME_ICON_ROUNDS_MIN = 1;

export const SAME_ICON_ROUNDS_MAX = 9;

const DEFAULT_SAME_ICON_ROUNDS = 1;

const EFFECT_NEEDS_CENTER: Readonly<Record<EffectId, boolean>> = {
  none: false,
  "pick-obstacle": false,
  "clear-obstacles": false,
  "place-obstacle": true,
  "take-random": false,
  invincible: true,
  "same-icon": false,
};

const effectCodec = enumOf(EFFECT_IDS);

const effectsOfShapesCodec = struct({
  triple: effectCodec,
  cube: effectCodec,
  diamond: effectCodec,
  plus: effectCodec,
  line: effectCodec,
  hold: effectCodec,
} satisfies Record<ShapeId, typeof effectCodec>);

type Assignment = Infer<typeof effectsOfShapesCodec>;

/**
 * @example isEffectAvailable("diamond", "invincible") // => true
 * @example isEffectAvailable("cube", "invincible") // => false
 * @example isEffectAvailable("cube", "take-random") // => true
 */
export const isEffectAvailable = (shape: ShapeId, effect: EffectId): boolean =>
  !EFFECT_NEEDS_CENTER[effect] || hasCenter(shape);

const isAssignmentAvailable = (assignment: Assignment): boolean =>
  SHAPE_IDS.every((shape) => isEffectAvailable(shape, assignment[shape]));

export const effectSetupCodec = refine(
  struct({
    assignment: effectsOfShapesCodec,
    sameIconRounds: uint({ min: SAME_ICON_ROUNDS_MIN, max: SAME_ICON_ROUNDS_MAX }),
    sameIconCells: uint({ min: 1, max: MARK_CELLS_MAX }),
  }),
  ({ assignment }) => isAssignmentAvailable(assignment),
  "An effect that needs a center cannot belong to a shape without one",
);

export type EffectSetup = Infer<typeof effectSetupCodec>;

export const DEFAULT_EFFECT_SETUP: EffectSetup = {
  assignment: {
    triple: "none",
    cube: "pick-obstacle",
    diamond: "place-obstacle",
    plus: "take-random",
    line: "clear-obstacles",
    hold: "invincible",
  },
  sameIconRounds: DEFAULT_SAME_ICON_ROUNDS,
  sameIconCells: MARK_CELLS_MAX,
};

export const effectsAvailableFor = (shape: ShapeId): EffectId[] =>
  EFFECT_IDS.filter((effect) => isEffectAvailable(shape, effect));

export const effectOfShape = ({ assignment }: EffectSetup, shape: ShapeId): EffectId =>
  assignment[shape];

export const isEffectInUse = (setup: EffectSetup, effect: EffectId): boolean =>
  SHAPE_IDS.some((shape) => effectOfShape(setup, shape) === effect);

export const withShapeEffect = (
  setup: EffectSetup,
  shape: ShapeId,
  effect: EffectId,
): EffectSetup =>
  isEffectAvailable(shape, effect)
    ? { ...setup, assignment: { ...setup.assignment, [shape]: effect } }
    : setup;

export const withSameIconRounds = (setup: EffectSetup, rounds: number): EffectSetup => ({
  ...setup,
  sameIconRounds: Math.min(Math.max(rounds, SAME_ICON_ROUNDS_MIN), SAME_ICON_ROUNDS_MAX),
});

export const withSameIconCells = (
  setup: EffectSetup,
  cells: number,
  cellCount: number,
): EffectSetup => ({
  ...setup,
  sameIconCells: storedCellCountOf(cells, cellCount),
});
