import type { EdgeDecoration, TileDecoration } from "@any-bingo/contract/appearance.ts";

export const compactTileDecoration = (decoration: TileDecoration): TileDecoration | undefined => {
  const { background, ring, preview, content, badges, marks } = decoration;
  const compact: TileDecoration = {
    ...(background === undefined ? {} : { background }),
    ...(ring === undefined ? {} : { ring }),
    ...(preview === undefined ? {} : { preview }),
    ...(content === undefined ? {} : { content }),
    ...(badges === undefined || badges.length === 0 ? {} : { badges }),
    ...(marks === undefined || marks.length === 0 ? {} : { marks }),
  };
  return Object.keys(compact).length === 0 ? undefined : compact;
};

export const compactEdgeDecoration = (decoration: EdgeDecoration): EdgeDecoration | undefined =>
  decoration.color === undefined ? undefined : { color: decoration.color };
