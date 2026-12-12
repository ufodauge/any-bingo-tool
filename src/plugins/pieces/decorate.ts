import type { TileBadge, TileDecorator } from "#/core/plugin/definePlugin.ts";
import type { PieceRows } from "#/plugins/pieces/def.ts";

const badgeIdOf = (index: number): string => `piece:${index}`;

/**
 * @example "piece:0"
 * @example "piece:12"
 * @example "piece:007"
 */
const PIECE_BADGE_ID = /^piece:(?<index>\d+)$/;

export const pieceIndexOf = (badgeId: string): number | undefined => {
  const index = PIECE_BADGE_ID.exec(badgeId)?.groups?.index;
  return index === undefined ? undefined : Number(index);
};

export const decoratePieces: TileDecorator<PieceRows> = (
  app,
  { boardIndex, tile, palette, iconUrls },
  rows,
) => {
  const badges: TileBadge[] = (rows[boardIndex] ?? []).flatMap((piece, index) =>
    piece.key === tile.key
      ? [
          {
            id: badgeIdOf(index),
            imageUrl: iconUrls[piece.icon],
            ringColor: piece.color === 0 ? undefined : palette[piece.color - 1],
          },
        ]
      : [],
  );
  return badges.length === 0 ? app : { ...app, badges: [...(app.badges ?? []), ...badges] };
};
