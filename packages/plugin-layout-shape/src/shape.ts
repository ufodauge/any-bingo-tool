import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "@any-bingo/contract/limits.ts";
import { clamp } from "@any-bingo/contract/util/number.ts";

export type ShapeState = {
  width: number;
  height: number;
  present: number[];
};

export const clampShapeSize = (n: number): number =>
  clamp(Math.trunc(n), { min: SHAPE_SIZE_MIN, max: SHAPE_SIZE_MAX });

export const fullShape = (width: number, height: number): ShapeState => ({
  width,
  height,
  present: Array.from({ length: width * height }, () => 1),
});

export const countPresent = (present: readonly number[]): number =>
  present.reduce<number>((n, v) => n + (v ? 1 : 0), 0);

export const resizeShape = (state: ShapeState, width: number, height: number): ShapeState => ({
  width,
  height,
  present: Array.from({ length: width * height }, (_, u) => {
    const x = u % width;
    const y = Math.floor(u / width);
    const isNewUnit = x >= state.width || y >= state.height;
    return isNewUnit ? 1 : (state.present[x + y * state.width] ?? 0);
  }),
});

export const setPresent = (state: ShapeState, u: number, value: 0 | 1): ShapeState => {
  const isOutOfRange = u < 0 || u >= state.present.length;
  if (isOutOfRange || state.present[u] === value) return state;
  const wouldEmptyShape = value === 0 && countPresent(state.present) <= 1;
  if (wouldEmptyShape) return state;
  return { ...state, present: state.present.map((v, i) => (i === u ? value : v)) };
};
