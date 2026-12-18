import {
  erasePlugin,
  type AnyPluginDefinition,
  type ContextOf,
  type PluginDefinition,
  type PluginId,
  type PluginShape,
} from "@any-bingo/contract/plugin.ts";
import type { BoardsQuery } from "@any-bingo/contract/ports/board.ts";
import type { IconsQuery } from "@any-bingo/contract/ports/icons.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";

import { activePluginsOf } from "#/activePlugins.ts";
import { createContext, type ErasedContext } from "#/context.ts";
import type { EngineSnapshot, SectionTag } from "#/snapshot.ts";
import { gridBoards } from "#/testing/boards.ts";

export type HarnessInput = {
  readonly plugins: readonly AnyPluginDefinition[];
  readonly boards?: BoardsQuery;
  readonly teams?: TeamsQuery;
  readonly icons?: IconsQuery;
  readonly sections?: Readonly<Record<SectionTag, unknown>>;
  readonly keptTags?: readonly SectionTag[];
  readonly locals?: Readonly<Record<PluginId, unknown>>;
};

export const TWO_TEAMS_WITH_SPARE_COLOR: TeamsQuery = { teamCount: 2, colorOwners: [1, 2, 0] };

export const iconsNamed = (labels: readonly string[]): IconsQuery => ({
  items: labels.map((label) => ({ label })),
});

export type Harness = {
  readonly snapshot: EngineSnapshot;
  contextOf(pluginId: PluginId): ErasedContext;
  contextFor<X extends PluginShape>(plugin: PluginDefinition<X>): ContextOf<X>;
};

export const createHarness = (input: HarnessInput): Harness => {
  const snapshot: EngineSnapshot = {
    sections: input.sections ?? {},
    keptTags: input.keptTags ?? [],
    locals: new Map(Object.entries(input.locals ?? {})),
    boards: input.boards ?? gridBoards({ size: 3 }),
    teams: input.teams ?? TWO_TEAMS_WITH_SPARE_COLOR,
    icons: input.icons ?? iconsNamed([]),
  };
  const active = activePluginsOf(input.plugins);
  const contextOf = (pluginId: PluginId): ErasedContext => {
    const plugin = active.pluginById(pluginId);
    if (plugin === undefined) throw new Error(`Unknown plugin "${pluginId}"`);
    return createContext(plugin, snapshot, active);
  };
  return {
    snapshot,
    contextOf,
    contextFor: <X extends PluginShape>(plugin: PluginDefinition<X>) =>
      contextOf(erasePlugin(plugin).id) as unknown as ContextOf<X>,
  };
};
