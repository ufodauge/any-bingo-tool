export type PaletteNumber = number;

export const NO_PALETTE_NUMBER: PaletteNumber = 0;

export type ColorToken = "unpainted" | "concealed";

export type ColorRef =
  | { readonly kind: "palette"; readonly number: PaletteNumber }
  | { readonly kind: "token"; readonly token: ColorToken };

export const paletteColor = (number: PaletteNumber): ColorRef => ({ kind: "palette", number });

export const tokenColor = (token: ColorToken): ColorRef => ({ kind: "token", token });

export const paletteColorOrNone = (number: PaletteNumber): ColorRef | undefined =>
  number === NO_PALETTE_NUMBER ? undefined : paletteColor(number);
