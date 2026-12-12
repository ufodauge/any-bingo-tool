import { INITIAL_APPEARANCE } from "#/core/plugin/decorate.ts";

export const UNPAINTED_COLOR = INITIAL_APPEARANCE.background;

export const withUnpainted = (palette: readonly string[]): string[] => [
  UNPAINTED_COLOR,
  ...palette,
];
