import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { hasOnlyUnitTiles, topologyOf } from "@any-bingo/contract/ports/board.ts";
import type { TileAt, TileMove } from "@any-bingo/contract/state.ts";

import { unchangedExecution, type Execution } from "#/execution.ts";
import { sharedStateOf } from "#/pluginState.ts";
import type { EngineScope } from "#/scope.ts";
import type { EngineSnapshot } from "#/snapshot.ts";
import { tileBoundPluginsOf, type FeatureTag, type TileBoundPlugin } from "#/tileBound.ts";

const tileMoverOf = (scope: EngineScope): AnyPluginDefinition | undefined =>
  scope.resolution.active.plugins.find((plugin) => plugin.tileMove !== undefined);

const keptTagsOf = (scope: EngineScope): readonly FeatureTag[] => {
  const mover = tileMoverOf(scope);
  return mover?.tileMove?.keptTags(sharedStateOf(mover, scope.snapshot)) ?? [];
};

const movingPluginsOf = (scope: EngineScope): readonly TileBoundPlugin[] => {
  if (tileMoverOf(scope) === undefined) return [];
  const kept = keptTagsOf(scope);
  return tileBoundPluginsOf(scope.resolution.active.plugins).filter(
    ({ tag }) => !kept.includes(tag),
  );
};

export const movingTagsOf = (scope: EngineScope): readonly FeatureTag[] =>
  movingPluginsOf(scope).map(({ tag }) => tag);

const isOccupiedBy = (
  bound: readonly TileBoundPlugin[],
  snapshot: EngineSnapshot,
  at: TileAt,
): boolean =>
  bound.some(({ plugin, tileBound }) => tileBound.occupies(sharedStateOf(plugin, snapshot), at));

const hasOnlyUnitTileBoards = ({ snapshot }: EngineScope): boolean =>
  snapshot.boards.boards.every(hasOnlyUnitTiles);

export const isTileMovable = (scope: EngineScope, at: TileAt): boolean =>
  hasOnlyUnitTileBoards(scope) && isOccupiedBy(movingPluginsOf(scope), scope.snapshot, at);

export const canMoveTile = (scope: EngineScope, { boardIndex, from, to }: TileMove): boolean => {
  const board = scope.snapshot.boards.boards[boardIndex];
  if (board === undefined || from === to || !hasOnlyUnitTileBoards(scope)) return false;
  const topology = topologyOf(board);
  if (topology.tileByKey(from) === undefined || topology.tileByKey(to) === undefined) return false;
  const moving = movingPluginsOf(scope);
  return (
    isOccupiedBy(moving, scope.snapshot, { boardIndex, key: from }) &&
    !isOccupiedBy(moving, scope.snapshot, { boardIndex, key: to })
  );
};

export const moveTile = (scope: EngineScope, move: TileMove): Execution => {
  if (!canMoveTile(scope, move)) return unchangedExecution(scope.snapshot);
  const { snapshot } = scope;
  const after: EngineSnapshot = {
    ...snapshot,
    sections: {
      ...snapshot.sections,
      ...Object.fromEntries(
        movingPluginsOf(scope).map(
          ({ tag, plugin, tileBound }) =>
            [tag, tileBound.relocate(sharedStateOf(plugin, snapshot), move)] as const,
        ),
      ),
    },
  };
  return { before: snapshot, after, applied: [], hints: [] };
};
