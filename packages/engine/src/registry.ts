import { PLUGIN_TAG_MAX, PLUGIN_TAG_MIN } from "@any-bingo/contract/limits.ts";
import type { AnyPluginDefinition, PluginId } from "@any-bingo/contract/plugin.ts";
import type { PortId } from "@any-bingo/contract/port.ts";
import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";

export type RegistryProblem =
  | { readonly kind: "duplicate-id"; readonly id: PluginId }
  | { readonly kind: "duplicate-tag"; readonly tag: number; readonly ids: readonly PluginId[] }
  | { readonly kind: "tag-out-of-range"; readonly id: PluginId; readonly tag: number }
  | { readonly kind: "tag-required"; readonly id: PluginId }
  | { readonly kind: "duplicate-tool-id"; readonly id: PluginId; readonly toolId: string }
  | {
      readonly kind: "duplicate-port-provider";
      readonly port: PortId;
      readonly ids: readonly PluginId[];
    }
  | { readonly kind: "duplicate-tile-mover"; readonly ids: readonly PluginId[] }
  | { readonly kind: "layout-slot-without-layout"; readonly id: PluginId }
  | { readonly kind: "unknown-default-layout"; readonly id: PluginId };

export class RegistryError extends Error {
  readonly problems: readonly RegistryProblem[];
  constructor(problems: readonly RegistryProblem[]) {
    super(`Invalid plugin registry: ${problems.map(({ kind }) => kind).join(", ")}`);
    this.problems = problems;
  }
}

export type Registry = {
  readonly plugins: readonly AnyPluginDefinition[];
  readonly defaultLayout: AnyPluginDefinition;
  pluginById(id: PluginId): AnyPluginDefinition | undefined;
  pluginByTag(tag: number): AnyPluginDefinition | undefined;
};

export type RegistryInput = {
  readonly plugins: readonly AnyPluginDefinition[];
  readonly defaultLayoutId: PluginId;
};

const groupBy = <T, K>(items: readonly T[], keyOf: (item: T) => K): Map<K, T[]> => {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
};

const groupsWithDuplicates = <T, K>(items: readonly T[], keyOf: (item: T) => K): [K, T[]][] =>
  [...groupBy(items, keyOf)].filter(([, group]) => group.length > 1);

const needsTag = (plugin: AnyPluginDefinition): boolean =>
  plugin.state !== undefined || plugin.slot !== undefined;

const idProblems = (plugins: readonly AnyPluginDefinition[]): RegistryProblem[] =>
  groupsWithDuplicates(plugins, (plugin) => plugin.id).map(([id]) => ({
    kind: "duplicate-id",
    id,
  }));

const isTagInRange = (tag: number): boolean =>
  Number.isInteger(tag) && tag >= PLUGIN_TAG_MIN && tag <= PLUGIN_TAG_MAX;

const tagProblems = (plugins: readonly AnyPluginDefinition[]): RegistryProblem[] => {
  const tagged = plugins.filter((plugin) => plugin.tag !== undefined);
  return [
    ...plugins
      .filter((plugin) => plugin.tag === undefined && needsTag(plugin))
      .map((plugin): RegistryProblem => ({ kind: "tag-required", id: plugin.id })),
    ...tagged
      .filter((plugin) => !isTagInRange(plugin.tag!))
      .map((plugin): RegistryProblem => ({
        kind: "tag-out-of-range",
        id: plugin.id,
        tag: plugin.tag!,
      })),
    ...groupsWithDuplicates(tagged, (plugin) => plugin.tag).map(
      ([tag, group]): RegistryProblem => ({
        kind: "duplicate-tag",
        tag: tag!,
        ids: group.map((plugin) => plugin.id),
      }),
    ),
  ];
};

const toolProblems = (plugins: readonly AnyPluginDefinition[]): RegistryProblem[] =>
  plugins.flatMap((plugin) =>
    groupsWithDuplicates(plugin.tools ?? [], (tool) => tool.id).map(
      ([toolId]): RegistryProblem => ({ kind: "duplicate-tool-id", id: plugin.id, toolId }),
    ),
  );

const providerProblems = (plugins: readonly AnyPluginDefinition[]): RegistryProblem[] =>
  groupsWithDuplicates(
    plugins.flatMap((plugin) =>
      (plugin.provides ?? []).map((provision) => ({ port: provision.port.id, id: plugin.id })),
    ),
    ({ port }) => port,
  ).map(([port, group]) => ({
    kind: "duplicate-port-provider",
    port,
    ids: group.map(({ id }) => id),
  }));

const tileMoverProblems = (plugins: readonly AnyPluginDefinition[]): RegistryProblem[] => {
  const movers = plugins.filter((plugin) => plugin.tileMove !== undefined);
  return movers.length > 1
    ? [{ kind: "duplicate-tile-mover", ids: movers.map(({ id }) => id) }]
    : [];
};

const layoutSlotProblems = (plugins: readonly AnyPluginDefinition[]): RegistryProblem[] =>
  plugins
    .filter((plugin) => plugin.slot === "layout" && plugin.layout === undefined)
    .map((plugin) => ({ kind: "layout-slot-without-layout", id: plugin.id }));

const defaultLayoutProblems = (input: RegistryInput): RegistryProblem[] =>
  input.plugins.some((plugin) => plugin.id === input.defaultLayoutId && plugin.slot === "layout")
    ? []
    : [{ kind: "unknown-default-layout", id: input.defaultLayoutId }];

export const registryProblemsOf = (input: RegistryInput): readonly RegistryProblem[] => [
  ...idProblems(input.plugins),
  ...tagProblems(input.plugins),
  ...toolProblems(input.plugins),
  ...providerProblems(input.plugins),
  ...tileMoverProblems(input.plugins),
  ...layoutSlotProblems(input.plugins),
  ...defaultLayoutProblems(input),
];

export const createRegistry = (input: RegistryInput): Result<Registry, RegistryError> => {
  const problems = registryProblemsOf(input);
  if (problems.length > 0) return err(new RegistryError(problems));
  const { plugins } = input;
  const byId = new Map(plugins.map((plugin) => [plugin.id, plugin]));
  const byTag = new Map(plugins.flatMap((p) => (p.tag === undefined ? [] : [[p.tag, p] as const])));
  return ok({
    plugins,
    defaultLayout: byId.get(input.defaultLayoutId)!,
    pluginById: (id) => byId.get(id),
    pluginByTag: (tag) => byTag.get(tag),
  });
};
