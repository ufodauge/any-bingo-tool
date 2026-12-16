import type { TileRef } from "#/appearance.ts";
import { enumOf, optional, refine, struct, uint, union, utf8, type Codec } from "#/codec/codec.ts";
import type { ColorRef, ColorToken } from "#/color.ts";
import { isIconName, type IconName } from "#/icon.ts";
import {
  BOARD_COUNT_MAX,
  COLORS_MAX,
  EDGE_KEYS_MAX,
  MARK_CELLS_MAX,
  PIECE_ICON_MAX,
} from "#/limits.ts";
import type { Target } from "#/target.ts";
import { WIRE_ID_BYTES_MAX, WIRE_TILE_SIDE_MAX } from "#/wire/limits.ts";

export const allValuesOf =
  <T extends string>() =>
  <const V extends readonly T[]>(values: V & ([T] extends [V[number]] ? unknown : never)): V =>
    values;

export const flagCodec: Codec<true | undefined> = {
  encode: (value, out) => out.byte(value === true ? 1 : 0),
  decode: (input) => {
    const byte = input.byte();
    if (byte > 1) {
      throw new Error(`Not a flag: ${byte}`);
    }
    return byte === 1 ? true : undefined;
  },
};

export const iconNameCodec: Codec<IconName> = refine(
  utf8({ maxBytes: WIRE_ID_BYTES_MAX }),
  isIconName,
  "Not an icon name",
) as Codec<IconName>;

export const idCodec: Codec<string> = utf8({ maxBytes: WIRE_ID_BYTES_MAX });

const COLOR_TOKENS = allValuesOf<ColorToken>()(["unpainted", "concealed"]);

export const colorRefCodec: Codec<ColorRef> = union({
  palette: { number: uint({ min: 1, max: COLORS_MAX }) },
  token: { token: enumOf(COLOR_TOKENS) },
});

export const optionalColorRefCodec = optional(colorRefCodec);

export const iconResourceIndexCodec: Codec<number> = uint({ max: PIECE_ICON_MAX });

export const boardIndexCodec: Codec<number> = uint({ max: BOARD_COUNT_MAX - 1 });

export const tileKeyCodec: Codec<number> = uint({ max: MARK_CELLS_MAX - 1 });

export const edgeIdCodec: Codec<number> = uint({ max: EDGE_KEYS_MAX - 1 });

export const tileRefCodec: Codec<TileRef> = struct({
  boardIndex: boardIndexCodec,
  tile: struct({
    key: tileKeyCodec,
    x: uint({ max: WIRE_TILE_SIDE_MAX - 1 }),
    y: uint({ max: WIRE_TILE_SIDE_MAX - 1 }),
    width: uint({ min: 1, max: WIRE_TILE_SIDE_MAX }),
    height: uint({ min: 1, max: WIRE_TILE_SIDE_MAX }),
  }),
  tileIndex: uint({ max: MARK_CELLS_MAX - 1 }),
});

export const targetCodec: Codec<Target> = union({
  tile: { boardIndex: boardIndexCodec, key: tileKeyCodec },
  edge: { boardIndex: boardIndexCodec, edge: edgeIdCodec },
  unit: { boardIndex: boardIndexCodec, unit: tileKeyCodec },
  badge: { boardIndex: boardIndexCodec, key: tileKeyCodec, badgeId: idCodec },
});
