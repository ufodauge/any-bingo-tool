import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";

import type { EngineSnapshot } from "#/snapshot.ts";

export const sharedStateOf = (plugin: AnyPluginDefinition, snapshot: EngineSnapshot): unknown =>
  plugin.tag === undefined || plugin.state === undefined
    ? undefined
    : (snapshot.sections[plugin.tag] ?? plugin.state.empty());

export const localStateOf = (plugin: AnyPluginDefinition, snapshot: EngineSnapshot): unknown =>
  snapshot.locals.get(plugin.id) ?? plugin.local?.empty();
