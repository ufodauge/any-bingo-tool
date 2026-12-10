import { CUSTOM_POINT_MAX } from "../../core/state/limits";

const clampPoint = (value: number): number =>
  Math.max(-CUSTOM_POINT_MAX, Math.min(CUSTOM_POINT_MAX, value));

export const pointAt = (points: readonly number[], teamIndex: number): number =>
  points[teamIndex] ?? 0;

/** @example updatePointAt([1], 2, (v) => v + 5) // => [1, 0, 5] */
export const updatePointAt = (
  points: readonly number[],
  teamIndex: number,
  update: (value: number) => number,
): number[] =>
  Array.from({ length: Math.max(points.length, teamIndex + 1) }, (_, i) =>
    i === teamIndex ? clampPoint(update(pointAt(points, i))) : pointAt(points, i),
  );
