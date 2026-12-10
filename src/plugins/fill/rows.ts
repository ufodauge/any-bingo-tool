// 塗りの行 (キー = タイルの anchor、値 = パレット番号 + 1、0 = 未塗り) を書き換える純関数。
// colorCount はパレットの色数で、値は 0..colorCount に収める。
// 値を指定して書く clampValue / setAt は縁どり・壁とも共通なので core/state/keyedWrite.ts にある
export { clampValue, setAt } from "../../core/state/keyedWrite";

/** 0 -> 1 -> ... -> colorCount -> 0 と色を送る */
export const nextValue = (value: number, colorCount: number): number =>
  (value + 1) % (colorCount + 1);

export const cycleAt = (row: readonly number[], key: number, colorCount: number): number[] =>
  row.map((v, i) => (i === key ? nextValue(v, colorCount) : v));
