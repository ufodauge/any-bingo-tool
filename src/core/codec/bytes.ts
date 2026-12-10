export const VARINT_BYTES_MAX = 8;

export const normalizeSeed = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.abs(Math.trunc(value)), Number.MAX_SAFE_INTEGER);
};

export const encodeVarint = (input: number, out: number[]): void => {
  let value = normalizeSeed(input);
  for (;;) {
    const byte = value % 128;
    value = Math.floor(value / 128);
    if (value > 0) {
      out.push(byte | 0x80);
    } else {
      out.push(byte);
      return;
    }
  }
};

export type Cursor = { pos: number };

export const readByte = (bytes: Uint8Array, cursor: Cursor, label: string): number => {
  const byte = bytes[cursor.pos];
  if (byte === undefined) {
    throw new Error(`Unexpected end of buffer (${label})`);
  }
  cursor.pos += 1;
  return byte;
};

export const decodeVarint = (bytes: Uint8Array, cursor: Cursor, label: string): number => {
  let result = 0;
  let multiplier = 1;
  for (let i = 0; i < VARINT_BYTES_MAX; i++) {
    const byte = readByte(bytes, cursor, label);
    result += (byte & 0x7f) * multiplier;
    if ((byte & 0x80) === 0) {
      if (!Number.isSafeInteger(result)) {
        throw new Error(`Varint out of range (${label})`);
      }
      return result;
    }
    multiplier *= 128;
  }
  throw new Error(`Varint too long (${label})`);
};

export const zigzag = (value: number): number => (value >= 0 ? value * 2 : -value * 2 - 1);
export const unzigzag = (value: number): number => (value % 2 === 0 ? value / 2 : -(value + 1) / 2);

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
  return [0, 0, 0];
};

export const rgbToColor = (r: number, g: number, b: number): string =>
  `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;

export const normalizeColor = (color: string): string => rgbToColor(...colorToRgb(color));
