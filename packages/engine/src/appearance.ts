import {
  DECORATION_LAYERS,
  type Afterimage,
  type Badge,
  type DecorationLayer,
  type EdgeDecoration,
  type TileContent,
  type TileDecoration,
  type TileMark,
  type TileRef,
} from "@any-bingo/contract/appearance.ts";
import type { ColorRef } from "@any-bingo/contract/color.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { EdgeId } from "@any-bingo/contract/topology/topology.ts";

import { contextOfPlugin, type EngineScope } from "#/scope.ts";

export type TileAppearance = {
  readonly background?: ColorRef;
  readonly ring?: ColorRef;
  readonly preview?: ColorRef;
  readonly content?: TileContent;
  readonly badges: readonly Badge[];
  readonly note?: string;
  readonly marks: readonly TileMark[];
  readonly afterimage?: Afterimage;
  readonly hidesNote?: true;
};

export type EdgeAppearance = { readonly color?: ColorRef };

export const DEFAULT_DECORATION_LAYER: DecorationLayer = "paint";

export const EMPTY_TILE_APPEARANCE: TileAppearance = { badges: [], marks: [] };

const layerRank = (plugin: AnyPluginDefinition): number =>
  DECORATION_LAYERS.indexOf(plugin.layer ?? DEFAULT_DECORATION_LAYER);

export const inLayerOrder = (
  plugins: readonly AnyPluginDefinition[],
): readonly AnyPluginDefinition[] => plugins.toSorted((a, b) => layerRank(a) - layerRank(b));

const withoutUndefined = <T extends object>(fields: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== undefined),
  ) as Partial<T>;

const uniqueInOrder = <T>(items: readonly T[]): readonly T[] => [...new Set(items)];

export const mergeTileAppearance = (
  base: TileAppearance,
  next: TileDecoration,
): TileAppearance => ({
  ...base,
  ...withoutUndefined({
    background: next.background,
    ring: next.ring,
    preview: next.preview,
    content: next.content,
    note: next.note,
    afterimage: next.afterimage,
  }),
  badges: [...base.badges, ...(next.badges ?? [])],
  marks: uniqueInOrder([...base.marks, ...(next.marks ?? [])]),
  ...(base.hidesNote === true || next.hidesNote === true ? { hidesNote: true as const } : {}),
});

const layeredTileAppearance = (
  scope: EngineScope,
  plugins: readonly AnyPluginDefinition[],
  at: TileRef,
): TileAppearance =>
  inLayerOrder(plugins).reduce((appearance, plugin) => {
    const decoration = plugin.decorateTile?.(contextOfPlugin(scope, plugin), at);
    return decoration === undefined ? appearance : mergeTileAppearance(appearance, decoration);
  }, EMPTY_TILE_APPEARANCE);

export const tileAppearanceOf = (scope: EngineScope, at: TileRef): TileAppearance =>
  layeredTileAppearance(scope, scope.resolution.active.plugins, at);

export const featureTileAppearanceOf = (
  scope: EngineScope,
  at: TileRef,
  features: readonly number[],
): TileAppearance =>
  layeredTileAppearance(
    scope,
    scope.resolution.active.plugins.filter(
      ({ tag }) => tag !== undefined && features.includes(tag),
    ),
    at,
  );

export const edgeAppearanceOf = (
  scope: EngineScope,
  boardIndex: number,
  edge: EdgeId,
): EdgeAppearance =>
  inLayerOrder(scope.resolution.active.plugins).reduce<EdgeAppearance>((appearance, plugin) => {
    const decoration: EdgeDecoration | undefined = plugin.decorateEdge?.(
      contextOfPlugin(scope, plugin),
      boardIndex,
      edge,
    );
    return decoration?.color === undefined ? appearance : { color: decoration.color };
  }, {});
