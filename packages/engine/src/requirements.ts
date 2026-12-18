import type { Condition } from "@any-bingo/contract/condition.ts";
import type { AnyPluginDefinition, ProviderFacts } from "@any-bingo/contract/plugin.ts";
import type { PortId } from "@any-bingo/contract/port.ts";
import { jsonEqual } from "@any-bingo/contract/util/equal.ts";

import type { ActivePlugins } from "#/activePlugins.ts";
import { remedyFor, unmetConditions, type Remedy } from "#/conditions.ts";
import { isEnginePort } from "#/context.ts";

export type RequiredFix = { readonly condition: Condition; readonly remedy: Remedy };

export type Requirement = {
  readonly plugins: readonly AnyPluginDefinition[];
  readonly fixes: readonly RequiredFix[];
  readonly missingPorts: readonly PortId[];
};

export const NO_REQUIREMENT: Requirement = { plugins: [], fixes: [], missingPorts: [] };

export const isMet = ({ plugins, fixes, missingPorts }: Requirement): boolean =>
  plugins.length === 0 && fixes.length === 0 && missingPorts.length === 0;

export const isFixable = ({ missingPorts }: Requirement): boolean => missingPorts.length === 0;

const consumedProviderPortsOf = (plugin: AnyPluginDefinition): readonly PortId[] =>
  (plugin.consumes ?? []).map(({ id }) => id).filter((id) => !isEnginePort(id));

const providerCandidateOf = (
  registered: readonly AnyPluginDefinition[],
  port: PortId,
): AnyPluginDefinition | undefined =>
  registered.find(
    (plugin) =>
      plugin.slot === undefined &&
      (plugin.provides ?? []).some((provision) => provision.port.id === port),
  );

const withoutRepeats = <T>(items: readonly T[]): T[] =>
  items.filter((item, i) => items.findIndex((other) => jsonEqual(other, item)) === i);

export const requirementsOf = (
  registered: readonly AnyPluginDefinition[],
  active: ActivePlugins,
  facts: ProviderFacts,
  target: AnyPluginDefinition,
): Requirement => {
  const needed: AnyPluginDefinition[] = [];
  const fixes: RequiredFix[] = [];
  const missing: PortId[] = [];
  const visit = (plugin: AnyPluginDefinition): void => {
    fixes.push(
      ...unmetConditions(plugin.conditions ?? [], facts).map((condition) => ({
        condition,
        remedy: remedyFor(condition, facts),
      })),
    );
    for (const port of consumedProviderPortsOf(plugin)) {
      const isProvided =
        active.providerOf(port) !== undefined ||
        needed.some((other) => (other.provides ?? []).some((p) => p.port.id === port));
      if (isProvided) continue;
      const provider = providerCandidateOf(registered, port);
      if (provider === undefined) missing.push(port);
      else {
        needed.push(provider);
        visit(provider);
      }
    }
  };
  visit(target);
  return {
    plugins: needed.filter((plugin) => plugin.id !== target.id),
    fixes: withoutRepeats(fixes),
    missingPorts: withoutRepeats(missing),
  };
};

export const dependentsOf = (
  active: ActivePlugins,
  removed: AnyPluginDefinition,
): readonly AnyPluginDefinition[] => {
  const gone = new Set([removed.id]);
  for (;;) {
    const remaining = active.plugins.filter((plugin) => !gone.has(plugin.id));
    const provided = new Set(
      remaining.flatMap((plugin) => (plugin.provides ?? []).map(({ port }) => port.id)),
    );
    const lost = remaining.filter((plugin) =>
      consumedProviderPortsOf(plugin).some((port) => !provided.has(port)),
    );
    if (lost.length === 0) break;
    for (const plugin of lost) gone.add(plugin.id);
  }
  return active.plugins.filter((plugin) => gone.has(plugin.id) && plugin.id !== removed.id);
};
