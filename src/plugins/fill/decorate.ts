import type { TileDecorator } from "../../core/plugin/definePlugin";
import type { KeyedRows } from "../../core/state/keyed";

const UNKNOWN_PALETTE_COLOR = "transparent";

export const decorateFill: TileDecorator<KeyedRows> = (
  app,
  { boardIndex, tile, palette },
  rows,
) => {
  const value = rows[boardIndex]?.[tile.key] ?? 0;
  if (value === 0) {
    return app;
  }
  return { ...app, background: palette[value - 1] ?? UNKNOWN_PALETTE_COLOR };
};
