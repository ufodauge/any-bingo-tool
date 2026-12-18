import { DECORATION_LAYERS } from "#/appearance.ts";
import {
  enumOf,
  list,
  optional,
  refine,
  struct,
  uint,
  union,
  utf8,
  type Codec,
  type Infer,
} from "#/codec/codec.ts";
import type { Condition } from "#/condition.ts";
import { TEAM_COUNT_MAX } from "#/limits.ts";
import type { Lifetime, LocalPersistence } from "#/state.ts";
import type { TargetKind } from "#/target.ts";
import { allValuesOf, flagCodec, iconNameCodec, idCodec } from "#/wire/common.ts";
import {
  WIRE_CAPACITY_MAX,
  WIRE_LABEL_BYTES_MAX,
  WIRE_TAG_MAX,
  WIRE_TILE_SIDE_MAX,
} from "#/wire/limits.ts";

const LIFETIMES = allValuesOf<Lifetime>()(["round", "tiles", "lattice", "persistent"]);
const LOCAL_PERSISTENCES = allValuesOf<LocalPersistence>()(["device", "session"]);
const TARGET_KINDS = allValuesOf<TargetKind>()(["tile", "edge", "unit", "badge"]);
const SETTINGS_GROUPS = ["grid", "marker"] as const;
const SLOTS = ["rule"] as const;
const BOARD_COUNTS = [1, 2] as const;

export const TOOL_HANDLES = ["options", "click", "press", "enter", "release", "grabbable"] as const;

export type ToolHandle = (typeof TOOL_HANDLES)[number];

export const wireConditionCodec: Codec<Condition> = union({
  "board-count": { equals: enumOf(BOARD_COUNTS) },
  "board-size": { oneOf: list(uint({ min: 1, max: WIRE_TILE_SIDE_MAX }), { max: 16 }) },
  "board-size-at-least": { min: uint({ min: 1, max: WIRE_TILE_SIDE_MAX }) },
  "unit-cells": {},
  "team-count": { equals: uint({ max: TEAM_COUNT_MAX }) },
  "per-board-seed": {},
  "empty-contents": {},
});

const toolCodec = struct({
  id: idCodec,
  label: refine(
    utf8({ maxBytes: WIRE_LABEL_BYTES_MAX }),
    (label) => label.length > 0,
    "Empty label",
  ),
  icon: iconNameCodec,
  primary: flagCodec,
  listensTo: list(enumOf(TARGET_KINDS), { max: TARGET_KINDS.length }),
  onlyWhenOwnSlotActive: flagCodec,
  defaultWhenOwnSlotActive: flagCodec,
  handles: list(enumOf(TOOL_HANDLES), { max: TOOL_HANDLES.length }),
});

export const wireManifestCodec = struct({
  id: refine(idCodec, (id) => id.length > 0, "Empty id"),
  tag: uint({ max: WIRE_TAG_MAX }),
  label: refine(
    utf8({ maxBytes: WIRE_LABEL_BYTES_MAX }),
    (label) => label.length > 0,
    "Empty label",
  ),
  icon: iconNameCodec,
  slot: optional(enumOf(SLOTS)),
  enabledByDefault: flagCodec,
  conditions: list(wireConditionCodec, { max: 8 }),
  state: optional(
    struct({ lifetime: enumOf(LIFETIMES), capacity: uint({ max: WIRE_CAPACITY_MAX }) }),
  ),
  local: optional(struct({ persistence: enumOf(LOCAL_PERSISTENCES) })),
  consumes: list(idCodec, { max: 8 }),
  layer: optional(enumOf(DECORATION_LAYERS)),
  entries: list(uint({ max: 31 }), { max: 32 }),
  tools: list(toolCodec, { max: 16 }),
  settingsGroup: optional(enumOf(SETTINGS_GROUPS)),
});

export type WireManifest = Infer<typeof wireManifestCodec>;

export type WireToolManifest = WireManifest["tools"][number];
