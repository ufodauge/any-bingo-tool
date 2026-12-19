import { enumOf, list, struct, uint, utf8, type Infer } from "#/codec/codec.ts";
import { ICON_NAMES } from "#/icon.ts";
import { PLUGIN_TAG_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";

const FEATURE_LABEL_BYTES_MAX = 96;

const tileBoundQueryCodec = struct({
  features: list(
    struct({
      tag: uint({ max: PLUGIN_TAG_MAX }),
      icon: enumOf(ICON_NAMES),
      label: utf8({ maxBytes: FEATURE_LABEL_BYTES_MAX }),
    }),
    { max: PLUGIN_TAG_MAX },
  ),
});

export type TileBoundQuery = Infer<typeof tileBoundQueryCodec>;

export type TileBoundFeature = TileBoundQuery["features"][number];

export const tileBoundPort = definePort({ id: "tile-bound", query: tileBoundQueryCodec });
