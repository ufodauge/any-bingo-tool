import type { Op } from "@any-bingo/contract/op.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { topologyOf } from "@any-bingo/contract/ports/board.ts";
import type { OccupancyQuery } from "@any-bingo/contract/ports/occupancy.ts";
import type { TileAt } from "@any-bingo/contract/state.ts";

import { sharedStateOf } from "#/pluginState.ts";
import type { EngineSnapshot } from "#/snapshot.ts";

type TileBoundPlugin = {
  readonly plugin: AnyPluginDefinition;
  readonly tag: number;
  readonly tileBound: NonNullable<NonNullable<AnyPluginDefinition["state"]>["tileBound"]>;
};

type Relocation = Extract<Op, { readonly kind: "relocate-tile" }>;

export const tileBoundPluginsOf = (
  plugins: readonly AnyPluginDefinition[],
): readonly TileBoundPlugin[] =>
  plugins.flatMap((plugin) =>
    plugin.state?.tileBound === undefined || plugin.tag === undefined
      ? []
      : [{ plugin, tag: plugin.tag, tileBound: plugin.state.tileBound }],
  );

const isOccupiedBy = (
  bound: readonly TileBoundPlugin[],
  snapshot: EngineSnapshot,
  at: TileAt,
): boolean =>
  bound.some(({ plugin, tileBound }) => tileBound.occupies(sharedStateOf(plugin, snapshot), at));

const flagsOf = (
  bound: TileBoundPlugin,
  snapshot: EngineSnapshot,
  boardIndex: number,
  keys: readonly number[],
): Uint8Array => {
  const flags = new Uint8Array(Math.max(0, ...keys.map((key) => key + 1)));
  for (const key of keys) {
    if (isOccupiedBy([bound], snapshot, { boardIndex, key })) flags[key] = 1;
  }
  return flags;
};

export const occupancyOf = (
  snapshot: EngineSnapshot,
  plugins: readonly AnyPluginDefinition[],
): OccupancyQuery => ({
  features: tileBoundPluginsOf(plugins).map((bound) => ({
    tag: bound.tag,
    icon: bound.plugin.icon,
    label: bound.plugin.label,
    boards: snapshot.boards.boards.map((board, boardIndex) =>
      flagsOf(
        bound,
        snapshot,
        boardIndex,
        topologyOf(board).tiles.map(({ key }) => key),
      ),
    ),
  })),
});

const movingPluginsOf = (
  plugins: readonly AnyPluginDefinition[],
  features: readonly number[],
): readonly TileBoundPlugin[] =>
  tileBoundPluginsOf(plugins).filter(({ tag }) => features.includes(tag));

export const canRelocateTile = (
  snapshot: EngineSnapshot,
  plugins: readonly AnyPluginDefinition[],
  { boardIndex, from, to, features }: Omit<Relocation, "kind">,
): boolean => {
  const board = snapshot.boards.boards[boardIndex];
  if (board === undefined || from === to) return false;
  const topology = topologyOf(board);
  if (topology.tileByKey(from) === undefined || topology.tileByKey(to) === undefined) return false;
  const moving = movingPluginsOf(plugins, features);
  return (
    isOccupiedBy(moving, snapshot, { boardIndex, key: from }) &&
    !isOccupiedBy(moving, snapshot, { boardIndex, key: to })
  );
};

export const relocateSections = (
  snapshot: EngineSnapshot,
  plugins: readonly AnyPluginDefinition[],
  { boardIndex, from, to, features }: Omit<Relocation, "kind">,
): EngineSnapshot => ({
  ...snapshot,
  sections: {
    ...snapshot.sections,
    ...Object.fromEntries(
      movingPluginsOf(plugins, features).map(
        ({ tag, plugin, tileBound }) =>
          [
            tag,
            tileBound.relocate(sharedStateOf(plugin, snapshot), { boardIndex, from, to }),
          ] as const,
      ),
    ),
  },
});
