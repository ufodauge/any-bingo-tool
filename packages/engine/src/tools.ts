import type { AnyPluginDefinition, PluginId } from "@any-bingo/contract/plugin.ts";

import type { ActiveSlots, EnabledResolution } from "#/scope.ts";

export type AnyToolDecl = NonNullable<AnyPluginDefinition["tools"]>[number];

export type ToolEntry = {
  readonly id: string;
  readonly plugin: AnyPluginDefinition;
  readonly tool: AnyToolDecl;
  readonly isSlotDefault: boolean;
};

export type ToolSelection = {
  readonly ruleId: PluginId | undefined;
  readonly toolId: string;
};

export const toolIdOf = (plugin: AnyPluginDefinition, tool: AnyToolDecl): string =>
  `${plugin.id}.${tool.id}`;

export const isOwnSlotActive = (plugin: AnyPluginDefinition, slots: ActiveSlots): boolean => {
  switch (plugin.slot) {
    case "layout":
      return plugin.id === slots.layoutId;
    case "rule":
      return plugin.id === slots.ruleId;
    case undefined:
      return true;
  }
};

export const collectTools = ({ active, slots }: EnabledResolution): readonly ToolEntry[] =>
  active.plugins.flatMap((plugin) =>
    (plugin.tools ?? [])
      .filter((tool) => tool.onlyWhenOwnSlotActive !== true || isOwnSlotActive(plugin, slots))
      .map((tool) => ({
        id: toolIdOf(plugin, tool),
        plugin,
        tool,
        isSlotDefault: tool.defaultWhenOwnSlotActive === true && isOwnSlotActive(plugin, slots),
      })),
  );

export const primaryTool = (tools: readonly ToolEntry[]): ToolEntry | undefined =>
  tools.find(({ isSlotDefault }) => isSlotDefault) ??
  tools.find(({ tool }) => tool.primary === true);

export const selectedToolIdOf = (
  selection: ToolSelection | undefined,
  ruleId: PluginId | undefined,
): string | undefined => (selection?.ruleId === ruleId ? selection?.toolId : undefined);

export const resolveTool = (
  tools: readonly ToolEntry[],
  selectedId: string | undefined,
): ToolEntry | undefined => tools.find(({ id }) => id === selectedId) ?? primaryTool(tools);
