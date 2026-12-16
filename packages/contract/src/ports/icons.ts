import { list, struct, utf8, type Infer } from "#/codec/codec.ts";
import { PIECE_ICON_MAX } from "#/limits.ts";
import { definePort } from "#/port.ts";

const ICON_LABEL_BYTES_MAX = 256;

const iconsQueryCodec = struct({
  items: list(struct({ label: utf8({ maxBytes: ICON_LABEL_BYTES_MAX }) }), {
    max: PIECE_ICON_MAX + 1,
  }),
});

export type IconsQuery = Infer<typeof iconsQueryCodec>;

export type IconResourceIndex = number;

export const iconsPort = definePort({ id: "icons", query: iconsQueryCodec });
