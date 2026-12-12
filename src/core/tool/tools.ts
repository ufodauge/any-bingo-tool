import type { ErasedPlugin, ToolDef } from "#/core/plugin/definePlugin.ts";

const assertUniqueToolIds = (tools: readonly ToolDef[]): void => {
  const duplicated = tools.find(({ id }, i) => tools.findIndex((tool) => tool.id === id) !== i);
  if (duplicated !== undefined) {
    throw new Error(`Tool id "${duplicated.id}" is duplicated`);
  }
};

const isLayoutSpecific = (tool: ToolDef): boolean => tool.forLayout !== undefined;

const isShownForLayout = (tool: ToolDef, layoutTag: number | undefined): boolean =>
  !isLayoutSpecific(tool) || layoutTag === undefined || tool.forLayout === layoutTag;

export const collectTools = (plugins: readonly ErasedPlugin[], layoutTag?: number): ToolDef[] => {
  const all = plugins.flatMap((plugin) => plugin.tools ?? []);
  assertUniqueToolIds(all);
  return all
    .filter((tool) => isShownForLayout(tool, layoutTag))
    .toSorted((a, b) => Number(isLayoutSpecific(a)) - Number(isLayoutSpecific(b)));
};

export const primaryTool = (tools: readonly ToolDef[]): ToolDef | undefined =>
  tools.find((tool) => tool.primary);

export const toggleableTools = (tools: readonly ToolDef[]): ToolDef[] =>
  tools.filter((tool) => !tool.primary);

export const resolveTool = (
  tools: readonly ToolDef[],
  toolId: string | undefined,
): ToolDef | undefined => tools.find((tool) => tool.id === toolId) ?? primaryTool(tools);
