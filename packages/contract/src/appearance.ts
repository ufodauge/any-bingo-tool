import type { ColorRef } from "#/color.ts";
import type { IconResourceIndex } from "#/ports/icons.ts";
import type { Tile } from "#/topology/topology.ts";

export const DECORATION_LAYERS = ["paint", "content", "cover", "mark"] as const;

export type DecorationLayer = (typeof DECORATION_LAYERS)[number];

export type TileMark =
  | "highlight"
  | "candidate"
  | "draft"
  | "discouraged"
  | "unavailable"
  | "obstacle"
  | "invincible"
  | "idle";

export type Badge = {
  readonly id: string;
  readonly resource?: IconResourceIndex;
  readonly ring?: ColorRef;
  readonly text?: string;
};

export type TileContent =
  | { readonly kind: "resource"; readonly index: IconResourceIndex }
  | { readonly kind: "concealed"; readonly label: string }
  | { readonly kind: "none" };

export type TileDecoration = {
  readonly background?: ColorRef;
  readonly ring?: ColorRef;
  readonly preview?: ColorRef;
  readonly content?: TileContent;
  readonly badges?: readonly Badge[];
  readonly marks?: readonly TileMark[];
  readonly hidesBadgeText?: true;
};

export type EdgeDecoration = { readonly color?: ColorRef };

export type TileRef = {
  readonly boardIndex: number;
  readonly tile: Tile;
  readonly tileIndex: number;
};
