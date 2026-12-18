import type { Op } from "#/op.ts";
import type { AnyPort, CommandOf, QueryOf } from "#/port.ts";
import { boardPort } from "#/ports/board.ts";
import { iconsPort } from "#/ports/icons.ts";
import { occupancyPort } from "#/ports/occupancy.ts";
import { teamsPort } from "#/ports/teams.ts";
import type { SplitMix64 } from "#/util/random.ts";

export const ENGINE_PORTS = [boardPort, teamsPort, iconsPort, occupancyPort] as const;

export type EnginePort = (typeof ENGINE_PORTS)[number];

export type ReadablePort<R extends readonly AnyPort[]> = R[number] | EnginePort;

export type PluginContext<S, L, R extends readonly AnyPort[]> = {
  readonly state: S;
  readonly local: L;
  read<P extends ReadablePort<R>>(port: P): QueryOf<P>;
  random(...salt: readonly number[]): SplitMix64;
  setState(next: S): Op;
  setLocal(next: L): Op;
  command<P extends ReadablePort<R>>(port: P, command: CommandOf<P>): Op;
};
