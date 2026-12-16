import type { Condition } from "@any-bingo/contract/condition.ts";
import type { AnyPluginDefinition, PluginId, ProviderFacts } from "@any-bingo/contract/plugin.ts";
import type { PortId } from "@any-bingo/contract/port.ts";

import { activePluginsOf } from "#/activePlugins.ts";
import { unmetConditions } from "#/conditions.ts";
import { isEnginePort } from "#/context.ts";
import type { Registry } from "#/registry.ts";
import type { EnabledResolution } from "#/scope.ts";

export type BlockReason =
  | { readonly kind: "missing-port"; readonly port: PortId }
  | { readonly kind: "unmet-conditions"; readonly conditions: readonly Condition[] };

export type PluginAvailability =
  | { readonly kind: "on" }
  | { readonly kind: "off" }
  | { readonly kind: "locked" }
  | { readonly kind: "blocked"; readonly reason: BlockReason };

export type PluginOverrides = Readonly<Record<PluginId, boolean>>;

export type Selection = {
  readonly overrides: PluginOverrides;
  readonly layoutTag: number;
  readonly ruleId: PluginId | undefined;
};

export type EnablingInput = {
  readonly registry: Registry;
  readonly selection: Selection;
  readonly facts: ProviderFacts;
};

const AVAILABLE_ON: PluginAvailability = { kind: "on" };
const AVAILABLE_OFF: PluginAvailability = { kind: "off" };
const AVAILABLE_LOCKED: PluginAvailability = { kind: "locked" };

export const chosenLayoutOf = (registry: Registry, layoutTag: number): AnyPluginDefinition => {
  const byTag = registry.pluginByTag(layoutTag);
  return byTag?.slot === "layout" ? byTag : registry.defaultLayout;
};

export const chosenRuleOf = (
  registry: Registry,
  ruleId: PluginId | undefined,
): AnyPluginDefinition | undefined => {
  const byId = ruleId === undefined ? undefined : registry.pluginById(ruleId);
  return byId?.slot === "rule" ? byId : undefined;
};

export const isChosenOn = (plugin: AnyPluginDefinition, overrides: PluginOverrides): boolean =>
  overrides[plugin.id] ?? plugin.enabledByDefault === true;

type Blocks = ReadonlyMap<PluginId, BlockReason>;

const blocksByConditions = (
  candidates: readonly AnyPluginDefinition[],
  facts: ProviderFacts,
): Blocks =>
  new Map(
    candidates.flatMap((plugin): [PluginId, BlockReason][] => {
      const conditions = unmetConditions(plugin.conditions ?? [], facts);
      return conditions.length === 0 ? [] : [[plugin.id, { kind: "unmet-conditions", conditions }]];
    }),
  );

const providedPortsOf = (plugins: readonly AnyPluginDefinition[]): ReadonlySet<PortId> =>
  new Set(plugins.flatMap((plugin) => (plugin.provides ?? []).map(({ port }) => port.id)));

const missingPortOf = (
  plugin: AnyPluginDefinition,
  provided: ReadonlySet<PortId>,
): PortId | undefined =>
  (plugin.consumes ?? []).find(({ id }) => !isEnginePort(id) && !provided.has(id))?.id;

const settlePorts = (
  kept: readonly AnyPluginDefinition[],
  locked: ReadonlySet<PluginId>,
  blocks: Blocks,
): { readonly kept: readonly AnyPluginDefinition[]; readonly blocks: Blocks } => {
  const provided = providedPortsOf(kept);
  const newlyBlocked = kept.flatMap((plugin): [PluginId, BlockReason][] => {
    const port = locked.has(plugin.id) ? undefined : missingPortOf(plugin, provided);
    return port === undefined ? [] : [[plugin.id, { kind: "missing-port", port }]];
  });
  if (newlyBlocked.length === 0) return { kept, blocks };
  const blockedIds = new Set(newlyBlocked.map(([id]) => id));
  return settlePorts(
    kept.filter((plugin) => !blockedIds.has(plugin.id)),
    locked,
    new Map([...blocks, ...newlyBlocked]),
  );
};

const availabilityOf = (
  plugin: AnyPluginDefinition,
  facts: {
    readonly locked: ReadonlySet<PluginId>;
    readonly chosen: ReadonlySet<PluginId>;
    readonly blocks: Blocks;
  },
): PluginAvailability => {
  if (facts.locked.has(plugin.id)) return AVAILABLE_LOCKED;
  if (!facts.chosen.has(plugin.id)) return AVAILABLE_OFF;
  const reason = facts.blocks.get(plugin.id);
  return reason === undefined ? AVAILABLE_ON : { kind: "blocked", reason };
};

const isChosen = (
  plugin: AnyPluginDefinition,
  {
    selection,
    layout,
    rule,
  }: {
    readonly selection: Selection;
    readonly layout: AnyPluginDefinition;
    readonly rule: AnyPluginDefinition | undefined;
  },
): boolean => {
  switch (plugin.slot) {
    case "layout":
      return plugin.id === layout.id;
    case "rule":
      return plugin.id === rule?.id;
    case undefined:
      return isChosenOn(plugin, selection.overrides);
  }
};

export const resolveEnabled = ({
  registry,
  selection,
  facts,
}: EnablingInput): EnabledResolution => {
  const layout = chosenLayoutOf(registry, selection.layoutTag);
  const rule = chosenRuleOf(registry, selection.ruleId);
  const candidates = registry.plugins.filter((plugin) =>
    isChosen(plugin, { selection, layout, rule }),
  );
  const locked: ReadonlySet<PluginId> = new Set([layout.id]);
  const conditionBlocks = blocksByConditions(
    candidates.filter((plugin) => !locked.has(plugin.id)),
    facts,
  );
  const settled = settlePorts(
    candidates.filter((plugin) => !conditionBlocks.has(plugin.id)),
    locked,
    conditionBlocks,
  );
  const chosen = new Set(candidates.map((plugin) => plugin.id));
  return {
    registered: registry.plugins,
    active: activePluginsOf(settled.kept),
    availability: new Map(
      registry.plugins.map((plugin) => [
        plugin.id,
        availabilityOf(plugin, { locked, chosen, blocks: settled.blocks }),
      ]),
    ),
    slots: { layoutId: layout.id, ruleId: rule?.id },
  };
};
