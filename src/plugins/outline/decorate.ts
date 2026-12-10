import type { TileDecorator } from "../../core/plugin/definePlugin";
import type { KeyedRows } from "../../core/state/keyed";

/**
 * 縁どりの色を ring にする。背景・中身は触らない (伏せている間も縁どりは見せたい: 場所に付く情報なので)。
 * パレットに無い番号 (色を減らした直後の不整合など) は、色が決まらないので出さない
 */
export const decorateOutline: TileDecorator<KeyedRows> = (
  app,
  { boardIndex, tile, palette },
  rows,
) => {
  const value = rows[boardIndex]?.[tile.key] ?? 0;
  const color = value === 0 ? undefined : palette[value - 1];
  return color === undefined ? app : { ...app, ring: { color } };
};
