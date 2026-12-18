import type { IconName } from "@any-bingo/contract/icon.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { isUnitCellBoard, topologyOf } from "@any-bingo/contract/ports/board.ts";
import type { TileAt, TileMove } from "@any-bingo/contract/state.ts";

import { unchangedExecution, type Execution } from "#/execution.ts";
import { sharedStateOf } from "#/pluginState.ts";
import type { EngineScope } from "#/scope.ts";
import type { EngineSnapshot } from "#/snapshot.ts";

export type FeatureTag = number;

type TileBoundPlugin = {
  readonly plugin: AnyPluginDefinition;
  readonly tag: FeatureTag;
  readonly tileBound: NonNullable<NonNullable<AnyPluginDefinition["state"]>["tileBound"]>;
};

export type TileBoundFeature = {
  readonly tag: FeatureTag;
  readonly icon: IconName;
  readonly label: string;
};

const tileBoundPluginsOf = (plugins: readonly AnyPluginDefinition[]): readonly TileBoundPlugin[] =>
  plugins.flatMap((plugin) =>
    plugin.state?.tileBound === undefined || plugin.tag === undefined
      ? []
      : [{ plugin, tag: plugin.tag, tileBound: plugin.state.tileBound }],
  );

export const isTileBound = (plugin: AnyPluginDefinition): boolean =>
  plugin.state?.tileBound !== undefined && plugin.tag !== undefined;

export const tileBoundFeaturesOf = (scope: EngineScope): readonly TileBoundFeature[] =>
  tileBoundPluginsOf(scope.resolution.active.plugins).map(({ plugin, tag }) => ({
    tag,
    icon: plugin.icon,
    label: plugin.label,
  }));

export const movingTagsOf = (scope: EngineScope): readonly FeatureTag[] =>
  tileBoundFeaturesOf(scope)
    .map(({ tag }) => tag)
    .filter((tag) => !scope.snapshot.keptTags.includes(tag));

const movingPluginsOf = (scope: EngineScope): readonly TileBoundPlugin[] => {
  const moving = movingTagsOf(scope);
  return tileBoundPluginsOf(scope.resolution.active.plugins).filter(({ tag }) =>
    moving.includes(tag),
  );
};

const isOccupiedBy = (
  bound: readonly TileBoundPlugin[],
  snapshot: EngineSnapshot,
  at: TileAt,
): boolean =>
  bound.some(({ plugin, tileBound }) => tileBound.occupies(sharedStateOf(plugin, snapshot), at));

const hasUnitCellBoards = ({ snapshot }: EngineScope): boolean =>
  snapshot.boards.boards.every(isUnitCellBoard);

export const isTileMovable = (scope: EngineScope, at: TileAt): boolean =>
  hasUnitCellBoards(scope) && isOccupiedBy(movingPluginsOf(scope), scope.snapshot, at);

export const canMoveTile = (scope: EngineScope, { boardIndex, from, to }: TileMove): boolean => {
  const board = scope.snapshot.boards.boards[boardIndex];
  if (board === undefined || from === to || !hasUnitCellBoards(scope)) return false;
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
