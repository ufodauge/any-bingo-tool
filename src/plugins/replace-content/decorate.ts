import type { TileDecorator } from "../../core/plugin/definePlugin";
import type { KeyedRows } from "../../core/state/keyed";

export const decorateReplaceContent: TileDecorator<KeyedRows> = (
  app,
  { boardIndex, tile, iconUrls },
  rows,
) => {
  const value = rows[boardIndex]?.[tile.key] ?? 0;
  const url = value === 0 ? undefined : iconUrls[value - 1];
  return url === undefined || app.content.kind !== "icon"
    ? app
    : { ...app, content: { kind: "icon", url } };
};
