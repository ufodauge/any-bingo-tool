import type { AnyPluginDefinition, PluginId, Provision } from "@any-bingo/contract/plugin.ts";
import type { PortId } from "@any-bingo/contract/port.ts";

export type ProviderEntry = {
  readonly plugin: AnyPluginDefinition;
  readonly provision: Provision<unknown>;
};

export type ActivePlugins = {
  readonly plugins: readonly AnyPluginDefinition[];
  pluginById(id: PluginId): AnyPluginDefinition | undefined;
  providerOf(port: PortId): ProviderEntry | undefined;
};

const providerEntriesOf = (plugins: readonly AnyPluginDefinition[]): [PortId, ProviderEntry][] =>
  plugins.flatMap((plugin) =>
    (plugin.provides ?? []).map((provision): [PortId, ProviderEntry] => [
      provision.port.id,
      { plugin, provision },
    ]),
  );

export const activePluginsOf = (plugins: readonly AnyPluginDefinition[]): ActivePlugins => {
  const byId = new Map(plugins.map((plugin) => [plugin.id, plugin]));
  const providers = new Map(providerEntriesOf(plugins));
  return {
    plugins,
    pluginById: (id) => byId.get(id),
    providerOf: (port) => providers.get(port),
  };
};
