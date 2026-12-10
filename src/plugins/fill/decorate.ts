import type { TileDecorator } from "../../core/plugin/definePlugin";
import type { KeyedRows } from "../../core/state/keyed";

/** 塗り色を背景にする。未塗りは前の背景 (テーマに追従する未着色の色) のまま */
export const decorateFill: TileDecorator<KeyedRows> = (
  app,
  { boardIndex, tile, palette },
  rows,
) => {
  const value = rows[boardIndex]?.[tile.key] ?? 0;
  if (value === 0) {
    return app;
  }
  // パレットに無い番号 (色を減らした直後の不整合など) は透明にして目立たせる
  return { ...app, background: palette[value - 1] ?? "transparent" };
};
