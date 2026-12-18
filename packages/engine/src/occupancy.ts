import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { topologyOf } from "@any-bingo/contract/ports/board.ts";
import type { OccupancyQuery } from "@any-bingo/contract/ports/occupancy.ts";
import type { TileAt } from "@any-bingo/contract/state.ts";

import { sharedStateOf } from "#/pluginState.ts";
import type { EngineSnapshot } from "#/snapshot.ts";

type TileBoundPlugin = {
  readonly plugin: AnyPluginDefinition;
  readonly tileBound: NonNullable<NonNullable<AnyPluginDefinition["state"]>["tileBound"]>;
};

export const tileBoundPluginsOf = (
  plugins: readonly AnyPluginDefinition[],
): readonly TileBoundPlugin[] =>
  plugins.flatMap((plugin) =>
    plugin.state?.tileBound === undefined ? [] : [{ plugin, tileBound: plugin.state.tileBound }],
  );

const isOccupiedBy = (
  bound: readonly TileBoundPlugin[],
  snapshot: EngineSnapshot,
  at: TileAt,
): boolean =>
  bound.some(({ plugin, tileBound }) => tileBound.occupies(sharedStateOf(plugin, snapshot), at));

export const occupancyOf = (
  snapshot: EngineSnapshot,
  plugins: readonly AnyPluginDefinition[],
): OccupancyQuery => {
  const bound = tileBoundPluginsOf(plugins);
  return {
    boards: snapshot.boards.boards.map((board, boardIndex) => {
      const tiles = topologyOf(board).tiles;
      const flags = new Uint8Array(Math.max(0, ...tiles.map(({ key }) => key + 1)));
      for (const { key } of tiles) {
        if (isOccupiedBy(bound, snapshot, { boardIndex, key })) flags[key] = 1;
      }
      return flags;
    }),
  };
};

export const canRelocateTile = (
  snapshot: EngineSnapshot,
  plugins: readonly AnyPluginDefinition[],
  { boardIndex, from, to }: { boardIndex: number; from: number; to: number },
): boolean => {
  const board = snapshot.boards.boards[boardIndex];
  if (board === undefined || from === to) return false;
  const topology = topologyOf(board);
  if (topology.tileByKey(from) === undefined || topology.tileByKey(to) === undefined) return false;
  const bound = tileBoundPluginsOf(plugins);
  return (
    isOccupiedBy(bound, snapshot, { boardIndex, key: from }) &&
    !isOccupiedBy(bound, snapshot, { boardIndex, key: to })
  );
};

export const relocateSections = (
  snapshot: EngineSnapshot,
  plugins: readonly AnyPluginDefinition[],
  move: { boardIndex: number; from: number; to: number },
): EngineSnapshot => ({
  ...snapshot,
  sections: {
    ...snapshot.sections,
    ...Object.fromEntries(
      tileBoundPluginsOf(plugins).flatMap(({ plugin, tileBound }) =>
        plugin.tag === undefined
          ? []
          : [[plugin.tag, tileBound.relocate(sharedStateOf(plugin, snapshot), move)] as const],
      ),
    ),
  },
});
