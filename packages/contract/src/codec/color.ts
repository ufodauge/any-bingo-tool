/**
 * @example "#fff"
 * @example "#1A2"
 * @example "#09f"
 */
const SHORT_HEX_COLOR = /^#(?<digits>[0-9a-f]{3})$/i;

/**
 * @example "#ffffff"
 * @example "#1a2B3c"
 * @example "#000000"
 */
const LONG_HEX_COLOR = /^#(?<digits>[0-9a-f]{6})$/i;

export const colorToRgb = (color: string): [r: number, g: number, b: number] => {
  const shortDigits = SHORT_HEX_COLOR.exec(color)?.groups?.digits;
  if (shortDigits) {
    return [
      parseInt(shortDigits.charAt(0).repeat(2), 16),
      parseInt(shortDigits.charAt(1).repeat(2), 16),
      parseInt(shortDigits.charAt(2).repeat(2), 16),
    ];
  }
  const longDigits = LONG_HEX_COLOR.exec(color)?.groups?.digits;
  if (longDigits) {
    return [
      parseInt(longDigits.slice(0, 2), 16),
      parseInt(longDigits.slice(2, 4), 16),
      parseInt(longDigits.slice(4, 6), 16),
    ];
  }
  throw new Error(`Not a hex color: ${color}`);
};

export const rgbToColor = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
