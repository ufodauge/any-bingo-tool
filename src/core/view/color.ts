import type { ColorRef, ColorToken } from "@any-bingo/contract/color.ts";
import type { CSSProperties } from "react";

const TOKEN_COLORS: Readonly<Record<ColorToken, string>> = {
  unpainted: "var(--color-raised)",
  concealed: "var(--color-border-strong)",
};

/**
 * @example paletteVariable(1) // => "--palette-1"
 * @example paletteVariable(8) // => "--palette-8"
 */
export const paletteVariable = (number: number): string => `--palette-${number}`;

/**
 * @example cssColorOf({ kind: "palette", number: 2 }) // => "var(--palette-2)"
 * @example cssColorOf({ kind: "token", token: "unpainted" }) // => "var(--color-raised)"
 */
export const cssColorOf = (color: ColorRef): string =>
  color.kind === "palette" ? `var(${paletteVariable(color.number)})` : TOKEN_COLORS[color.token];

export const paletteStyleOf = (colors: readonly string[]): CSSProperties =>
  Object.fromEntries(colors.map((color, i) => [paletteVariable(i + 1), color]));
