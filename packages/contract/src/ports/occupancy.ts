import { enumOf, list, sizedBytes, struct, uint, utf8, type Infer } from "#/codec/codec.ts";
import { ICON_NAMES } from "#/icon.ts";
import { BOARD_COUNT_MAX, MARK_CELLS_MAX, PLUGIN_TAG_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";

const FEATURES_MAX = PLUGIN_TAG_MAX;
const FEATURE_LABEL_BYTES_MAX = 96;

const tileBoundFeatureCodec = struct({
  tag: uint({ max: PLUGIN_TAG_MAX }),
  icon: enumOf(ICON_NAMES),
  label: utf8({ maxBytes: FEATURE_LABEL_BYTES_MAX }),
  boards: list(sizedBytes({ max: MARK_CELLS_MAX }), { max: BOARD_COUNT_MAX }),
});

const occupancyQueryCodec = struct({
  features: list(tileBoundFeatureCodec, { max: FEATURES_MAX }),
});

export type OccupancyQuery = Infer<typeof occupancyQueryCodec>;

export type TileBoundFeature = OccupancyQuery["features"][number];

export type FeatureTag = number;

export const occupancyPort = definePort({ id: "occupancy", query: occupancyQueryCodec });

export const isTileOccupied = (
  occupancy: OccupancyQuery,
  tags: readonly FeatureTag[],
  boardIndex: number,
  key: number,
): boolean =>
  occupancy.features.some(
    ({ tag, boards }) => tags.includes(tag) && boards[boardIndex]?.[key] === 1,
  );

export const movingTagsOf = (
  occupancy: OccupancyQuery,
  kept: readonly FeatureTag[],
): readonly FeatureTag[] =>
  occupancy.features.flatMap(({ tag }) => (kept.includes(tag) ? [] : [tag]));
