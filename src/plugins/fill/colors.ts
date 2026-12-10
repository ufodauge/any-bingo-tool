import { INITIAL_APPEARANCE } from "../../core/plugin/decorate";

/** 未塗り (値 0) の色。テーマに追従させるため CSS 変数のまま持つ */
export const UNPAINTED_COLOR = INITIAL_APPEARANCE.background;

/** 値でそのまま引けるパレット (0 = 未塗り, 1.. = マーカー色) */
export const withUnpainted = (palette: readonly string[]): string[] => [
  UNPAINTED_COLOR,
  ...palette,
];
