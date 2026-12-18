import type { TileRef } from "@any-bingo/contract/appearance.ts";
import type { DocBlock } from "@any-bingo/contract/doc.ts";
import type { AnyPluginDefinition, PluginId, Slot } from "@any-bingo/contract/plugin.ts";
import type { MenuSection, Prompt, ViewNode } from "@any-bingo/contract/view.ts";

import { contextOfPlugin, type EngineScope } from "#/scope.ts";
import type { ToolEntry } from "#/tools.ts";

export type FromPlugin<T> = { readonly pluginId: PluginId; readonly value: T };

export type ViewNodes = readonly ViewNode<unknown>[];

const fromPlugins = <T>(
  scope: EngineScope,
  contribute: (plugin: AnyPluginDefinition) => T | undefined,
): readonly FromPlugin<T>[] =>
  scope.resolution.active.plugins.flatMap((plugin) => {
    const value = contribute(plugin);
    return value === undefined ? [] : [{ pluginId: plugin.id, value }];
  });

const nonEmpty = (nodes: ViewNodes | undefined): ViewNodes | undefined =>
  nodes === undefined || nodes.length === 0 ? undefined : nodes;

const nonEmptyBlocks = (blocks: readonly DocBlock[] | undefined): readonly DocBlock[] | undefined =>
  blocks === undefined || blocks.length === 0 ? undefined : blocks;

export const boardHeaderViews = (
  scope: EngineScope,
  boardIndex: number,
): readonly FromPlugin<ViewNodes>[] =>
  fromPlugins(scope, (plugin) =>
    nonEmpty(plugin.views?.boardHeader?.(contextOfPlugin(scope, plugin), boardIndex)),
  );

export const teamColumnViews = (
  scope: EngineScope,
  teamIndex: number,
): readonly FromPlugin<ViewNodes>[] =>
  fromPlugins(scope, (plugin) =>
    nonEmpty(plugin.views?.teamColumn?.(contextOfPlugin(scope, plugin), teamIndex)),
  );

export const guideViews = (scope: EngineScope): readonly FromPlugin<ViewNodes>[] =>
  fromPlugins(scope, (plugin) =>
    plugin.id === scope.resolution.slots.ruleId
      ? nonEmpty(plugin.views?.guide?.(contextOfPlugin(scope, plugin)))
      : undefined,
  );

export const handoutViews = (scope: EngineScope): readonly FromPlugin<readonly DocBlock[]>[] =>
  fromPlugins(scope, (plugin) =>
    plugin.id === scope.resolution.slots.ruleId
      ? nonEmptyBlocks(plugin.views?.handout?.(contextOfPlugin(scope, plugin)))
      : undefined,
  );

export const cellMenuViews = (
  scope: EngineScope,
  at: TileRef,
): readonly FromPlugin<MenuSection<unknown>>[] =>
  fromPlugins(scope, (plugin) => {
    const section = plugin.views?.cellMenu?.(contextOfPlugin(scope, plugin), at);
    return section === undefined || section.children.length === 0 ? undefined : section;
  });

const settingsOf = (scope: EngineScope, plugin: AnyPluginDefinition): ViewNodes | undefined =>
  nonEmpty(plugin.views?.settings?.(contextOfPlugin(scope, plugin)));

export const featureSettingsViews = (
  scope: EngineScope,
  plugin: AnyPluginDefinition,
): ViewNodes | undefined => (plugin.slot === undefined ? settingsOf(scope, plugin) : undefined);

export const slotSettingsViews = (
  scope: EngineScope,
  slot: Slot,
): readonly FromPlugin<ViewNodes>[] =>
  fromPlugins(scope, (plugin) => (plugin.slot === slot ? settingsOf(scope, plugin) : undefined));

export const toolOptionViews = (scope: EngineScope, entry: ToolEntry): ViewNodes =>
  entry.tool.options?.(contextOfPlugin(scope, entry.plugin)) ?? [];

export const promptViews = (scope: EngineScope): readonly FromPlugin<Prompt<unknown>>[] =>
  fromPlugins(scope, (plugin) => plugin.views?.prompt?.(contextOfPlugin(scope, plugin)));
