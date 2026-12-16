import type { AnyPluginDefinition, PluginId } from "@any-bingo/contract/plugin.ts";

import type { ActivePlugins } from "#/activePlugins.ts";
import { createContext, createPortReader, type ErasedContext } from "#/context.ts";
import type { PluginAvailability } from "#/enabling.ts";
import type { EngineSnapshot } from "#/snapshot.ts";

export type ActiveSlots = {
  readonly layoutId: PluginId;
  readonly ruleId: PluginId | undefined;
};

export type EnabledResolution = {
  readonly registered: readonly AnyPluginDefinition[];
  readonly active: ActivePlugins;
  readonly availability: ReadonlyMap<PluginId, PluginAvailability>;
  readonly slots: ActiveSlots;
};

export type EngineScope = {
  readonly snapshot: EngineSnapshot;
  readonly resolution: EnabledResolution;
};

const contextsByScope = new WeakMap<EngineScope, Map<PluginId, ErasedContext>>();

const portReaders = new WeakMap<EngineScope, ReturnType<typeof createPortReader>>();

const portReaderOf = (scope: EngineScope) => {
  const cached = portReaders.get(scope);
  if (cached !== undefined) return cached;
  const reader = createPortReader(scope.snapshot, scope.resolution.active);
  portReaders.set(scope, reader);
  return reader;
};

export const contextOfPlugin = (scope: EngineScope, plugin: AnyPluginDefinition): ErasedContext => {
  const contexts = contextsByScope.get(scope) ?? new Map<PluginId, ErasedContext>();
  contextsByScope.set(scope, contexts);
  const cached = contexts.get(plugin.id);
  if (cached !== undefined) return cached;
  const context = createContext(
    plugin,
    scope.snapshot,
    scope.resolution.active,
    portReaderOf(scope),
  );
  contexts.set(plugin.id, context);
  return context;
};

export const activePluginsOfScope = (scope: EngineScope): readonly AnyPluginDefinition[] =>
  scope.resolution.active.plugins;
