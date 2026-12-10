import type { TileDecorator } from "../../core/plugin/definePlugin";
import type { KeyedRows } from "../../core/state/keyed";

export const decorateOutline: TileDecorator<KeyedRows> = (
  app,
  { boardIndex, tile, palette },
  rows,
) => {
  const value = rows[boardIndex]?.[tile.key] ?? 0;
  const color = value === 0 ? undefined : palette[value - 1];
  return color === undefined ? app : { ...app, ring: { color } };
};
