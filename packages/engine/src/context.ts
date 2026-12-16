import type { PluginContext } from "@any-bingo/contract/context.ts";
import type { Op } from "@any-bingo/contract/op.ts";
import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { AnyPort, QueryOf } from "@any-bingo/contract/port.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { iconsPort } from "@any-bingo/contract/ports/icons.ts";
import { teamsPort } from "@any-bingo/contract/ports/teams.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";

import type { ActivePlugins } from "#/activePlugins.ts";
import { localStateOf, sharedStateOf } from "#/pluginState.ts";
import { mixSeed } from "#/seed.ts";
import type { EngineSnapshot } from "#/snapshot.ts";

export type ErasedContext = PluginContext<unknown, unknown, readonly AnyPort[]>;

export class PortAccessError extends Error {
  readonly kind: "undeclared" | "no-provider" | "no-command";
  constructor(kind: PortAccessError["kind"], pluginId: string, portId: string) {
    super(`Plugin "${pluginId}" cannot use port "${portId}": ${kind}`);
    this.kind = kind;
  }
}

const enginePortQueries = (snapshot: EngineSnapshot): ReadonlyMap<string, unknown> =>
  new Map<string, unknown>([
    [boardPort.id, snapshot.boards],
    [teamsPort.id, snapshot.teams],
    [iconsPort.id, snapshot.icons],
  ]);

const ENGINE_PORT_IDS: ReadonlySet<string> = new Set([boardPort.id, teamsPort.id, iconsPort.id]);

const declaresPort = (plugin: AnyPluginDefinition, port: AnyPort): boolean =>
  ENGINE_PORT_IDS.has(port.id) || (plugin.consumes ?? []).some(({ id }) => id === port.id);

const sharedSeedOf = (snapshot: EngineSnapshot): number => snapshot.boards.boards[0]?.seed ?? 0;

const queryOfProvidedPort = (
  plugin: AnyPluginDefinition,
  port: AnyPort,
  snapshot: EngineSnapshot,
  active: ActivePlugins,
): unknown => {
  const provider = active.providerOf(port.id);
  if (provider === undefined) throw new PortAccessError("no-provider", plugin.id, port.id);
  return provider.provision.query(sharedStateOf(provider.plugin, snapshot), {
    boards: snapshot.boards,
    teams: snapshot.teams,
  });
};

export const createContext = (
  plugin: AnyPluginDefinition,
  snapshot: EngineSnapshot,
  active: ActivePlugins,
): ErasedContext => {
  const engineQueries = enginePortQueries(snapshot);
  const assertDeclared = (port: AnyPort): void => {
    if (!declaresPort(plugin, port)) throw new PortAccessError("undeclared", plugin.id, port.id);
  };
  return {
    state: sharedStateOf(plugin, snapshot),
    local: localStateOf(plugin, snapshot),
    read: <P extends AnyPort>(port: P): QueryOf<P> => {
      assertDeclared(port);
      const query = engineQueries.has(port.id)
        ? engineQueries.get(port.id)
        : queryOfProvidedPort(plugin, port, snapshot, active);
      return query as QueryOf<P>;
    },
    random: (...salt) =>
      new SplitMix64(mixSeed([sharedSeedOf(snapshot), plugin.tag ?? 0, ...salt])),
    setState: (value): Op => ({ kind: "set-state", value }),
    setLocal: (value): Op => ({ kind: "set-local", value }),
    command: (port, command): Op => {
      assertDeclared(port);
      if (port.command === undefined) throw new PortAccessError("no-command", plugin.id, port.id);
      return { kind: "command", port: port.id, command };
    },
  };
};
