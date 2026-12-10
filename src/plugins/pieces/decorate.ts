import type { TileBadge, TileDecorator } from "../../core/plugin/definePlugin";
import type { PieceRows } from "./def";

/** バッジの id は盤の中での並びの添字。取り除くときに removePiece へそのまま渡す */
export const badgeIdOf = (index: number): string => `piece:${index}`;
export const pieceIndexOf = (badgeId: string): number | undefined => {
  const match = /^piece:(\d+)$/.exec(badgeId);
  return match ? Number(match[1]) : undefined;
};

/**
 * このタイルにいるキャラをバッジにする (置いた順 = 重なり順)。背景・中身は触らない。
 * 伏せている間も出す (場所に付く情報なので)。
 * 画像はアイコンリソースの icon 番目。範囲外 (リソースを差し替えた) は画像無しにして「?」を出す。
 * パレットに無い色は、色が決まらないのでリングを付けない
 */
export const decoratePieces: TileDecorator<PieceRows> = (
  app,
  { boardIndex, tile, palette, iconUrls },
  rows,
) => {
  const badges: TileBadge[] = [];
  rows[boardIndex]?.forEach((piece, index) => {
    if (piece.key !== tile.key) return;
    badges.push({
      id: badgeIdOf(index),
      imageUrl: iconUrls[piece.icon],
      ringColor: piece.color === 0 ? undefined : palette[piece.color - 1],
    });
  });
  return badges.length === 0 ? app : { ...app, badges: [...(app.badges ?? []), ...badges] };
};
