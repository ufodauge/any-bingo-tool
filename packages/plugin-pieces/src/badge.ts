export const badgeIdOf = (index: number): string => `piece:${index}`;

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
