import {
  bool,
  enumOf,
  list,
  optional,
  struct,
  uint,
  union,
  utf8,
  type Codec,
} from "#/codec/codec.ts";
import type { DiagramCell, DocBlock, DocCell, DocDiagram, DocItem } from "#/doc.ts";
import { allValuesOf, colorRefCodec, iconNameCodec, optionalColorRefCodec } from "#/wire/common.ts";
import {
  WIRE_DOC_BLOCKS_MAX,
  WIRE_DOC_CELLS_MAX,
  WIRE_DOC_ITEMS_MAX,
  WIRE_DOC_TEXT_BYTES_MAX,
  WIRE_LABEL_BYTES_MAX,
} from "#/wire/limits.ts";

const DIAGRAM_CELLS = allValuesOf<DiagramCell>()(["filled", "vacant", "any"]);
const HEADING_LEVELS = [1, 2] as const;

const textCodec = utf8({ maxBytes: WIRE_DOC_TEXT_BYTES_MAX });
const labelCodec = utf8({ maxBytes: WIRE_LABEL_BYTES_MAX });

const diagramCodec: Codec<DocDiagram> = struct({
  label: labelCodec,
  columns: uint({ min: 1, max: WIRE_DOC_CELLS_MAX }),
  cells: list(enumOf(DIAGRAM_CELLS), { max: WIRE_DOC_CELLS_MAX }),
  tint: optionalColorRefCodec,
});

const itemCodec: Codec<DocItem> = struct({
  text: textCodec,
  icon: optional(iconNameCodec),
  tint: optional(colorRefCodec),
});

const cellCodec = union({
  text: { text: textCodec },
  diagram: { diagram: diagramCodec },
}) as unknown as Codec<DocCell>;

export const wireDocBlockCodec: Codec<DocBlock> = union({
  heading: { level: enumOf(HEADING_LEVELS), text: labelCodec, icon: optional(iconNameCodec) },
  paragraph: { text: textCodec },
  list: {
    ordered: bool,
    items: list(itemCodec, { max: WIRE_DOC_ITEMS_MAX }),
    current: optional(uint({ max: WIRE_DOC_ITEMS_MAX })),
  },
  table: {
    header: list(labelCodec, { max: WIRE_DOC_ITEMS_MAX }),
    rows: list(list(cellCodec, { max: WIRE_DOC_ITEMS_MAX }), { max: WIRE_DOC_ITEMS_MAX }),
  },
  diagram: { diagram: diagramCodec },
}) as unknown as Codec<DocBlock>;

export const wireDocBlocksCodec: Codec<DocBlock[]> = list(wireDocBlockCodec, {
  max: WIRE_DOC_BLOCKS_MAX,
});
