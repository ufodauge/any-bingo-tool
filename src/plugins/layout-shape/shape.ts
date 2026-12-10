// 外形 mask の状態を扱う純関数 (React・atom に依存しない)
//
// present は W*H 個の 0/1 で、単位マス id (x + y * W) の並び。タイル・辺に付く状態は anchor / 辺 id をキーにするので、
// 外形を編集 (present だけを変更) してもほかのキーはずれない。幅・高さを変えると id が別物になる
import { SHAPE_SIZE_MAX, SHAPE_SIZE_MIN } from "../../core/state/limits.ts";

export type ShapeState = {
  width: number;
  height: number;
  /** 単位マスごとの有無 (0/1)。長さは width * height */
  present: number[];
};

export const clampShapeSize = (n: number): number =>
  Math.max(SHAPE_SIZE_MIN, Math.min(SHAPE_SIZE_MAX, Math.trunc(n)));

/** 全マスが有効な width x height */
export const fullShape = (width: number, height: number): ShapeState => ({
  width,
  height,
  present: Array.from({ length: width * height }, () => 1),
});

export const countPresent = (present: readonly number[]): number =>
  present.reduce<number>((n, v) => n + (v ? 1 : 0), 0);

/**
 * 幅・高さを変える。(x, y) が同じマスの有無は引き継ぎ、増えた分は有効にする
 * (広げた直後に何も見えない盤にならないように)
 */
export const resizeShape = (state: ShapeState, width: number, height: number): ShapeState => ({
  width,
  height,
  present: Array.from({ length: width * height }, (_, u) => {
    const x = u % width;
    const y = Math.floor(u / width);
    return x < state.width && y < state.height ? (state.present[x + y * state.width] ?? 0) : 1;
  }),
});

/** 単位マス u の有無を value にする。変えなくてよいときは同じ参照を返す */
export const setPresent = (state: ShapeState, u: number, value: 0 | 1): ShapeState => {
  if (u < 0 || u >= state.present.length || state.present[u] === value) return state;
  // 盤が空になると何も押せなくなる (欠けたマスは編集中しか見えない) ので、最後の 1 マスは消さない
  if (value === 0 && countPresent(state.present) <= 1) return state;
  return { ...state, present: state.present.map((v, i) => (i === u ? value : v)) };
};
