import {
  DECORATION_LAYERS,
  type Badge,
  type EdgeDecoration,
  type TileContent,
  type TileDecoration,
  type TileMark,
} from "#/appearance.ts";
import { enumOf, list, optional, struct, union, utf8, type Codec } from "#/codec/codec.ts";
import {
  allValuesOf,
  flagCodec,
  idCodec,
  iconResourceIndexCodec,
  optionalColorRefCodec,
} from "#/wire/common.ts";
import { WIRE_LABEL_BYTES_MAX } from "#/wire/limits.ts";

export const wireDecorationLayerCodec = enumOf(DECORATION_LAYERS);

const TILE_MARKS = allValuesOf<TileMark>()([
  "highlight",
  "candidate",
  "draft",
  "discouraged",
  "unavailable",
  "obstacle",
  "invincible",
  "idle",
]);

const BADGES_MAX = 8;

const tileContentCodec: Codec<TileContent> = union({
  resource: { index: iconResourceIndexCodec },
  concealed: { label: utf8({ maxBytes: WIRE_LABEL_BYTES_MAX }) },
  none: {},
});

const badgeCodec: Codec<Badge> = struct({
  id: idCodec,
  resource: optional(iconResourceIndexCodec),
  ring: optionalColorRefCodec,
  text: optional(utf8({ maxBytes: WIRE_LABEL_BYTES_MAX })),
});

export const wireTileDecorationCodec: Codec<TileDecoration> = struct({
  background: optionalColorRefCodec,
  ring: optionalColorRefCodec,
  content: optional(tileContentCodec),
  badges: list(badgeCodec, { max: BADGES_MAX }),
  marks: list(enumOf(TILE_MARKS), { max: TILE_MARKS.length }),
  preview: optionalColorRefCodec,
  hidesBadgeText: flagCodec,
});

export const wireEdgeDecorationCodec: Codec<EdgeDecoration> = struct({
  color: optionalColorRefCodec,
});
