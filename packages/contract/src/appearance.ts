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
  | "replaced"
  | "idle";

export type Badge = {
  readonly id: string;
  readonly resource?: IconResourceIndex;
  readonly ring?: ColorRef;
};

export type TileContent =
  | { readonly kind: "resource"; readonly index: IconResourceIndex }
  | { readonly kind: "concealed"; readonly label: string }
  | { readonly kind: "none" };

export type Afterimage = { readonly id: string; readonly color: ColorRef };

export type TileDecoration = {
  readonly background?: ColorRef;
  readonly ring?: ColorRef;
  readonly preview?: ColorRef;
  readonly content?: TileContent;
  readonly badges?: readonly Badge[];
  readonly note?: string;
  readonly marks?: readonly TileMark[];
  readonly afterimage?: Afterimage;
  readonly hidesNote?: true;
};

export type EdgeDecoration = { readonly color?: ColorRef };

export type TileRef = {
  readonly boardIndex: number;
  readonly tile: Tile;
  readonly tileIndex: number;
};
