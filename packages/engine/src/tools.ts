import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";

import type { ActiveSlots, EnabledResolution } from "#/scope.ts";

export type AnyToolDecl = NonNullable<AnyPluginDefinition["tools"]>[number];

export type ToolEntry = {
  readonly id: string;
  readonly plugin: AnyPluginDefinition;
  readonly tool: AnyToolDecl;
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
      .map((tool) => ({ id: toolIdOf(plugin, tool), plugin, tool })),
  );

export const primaryTool = (tools: readonly ToolEntry[]): ToolEntry | undefined =>
  tools.find(({ tool }) => tool.primary === true);

export const resolveTool = (
  tools: readonly ToolEntry[],
  selectedId: string | undefined,
): ToolEntry | undefined => tools.find(({ id }) => id === selectedId) ?? primaryTool(tools);
