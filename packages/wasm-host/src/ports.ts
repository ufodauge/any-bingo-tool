import { ENGINE_PORTS } from "@any-bingo/contract/context.ts";
import type { AnyPort } from "@any-bingo/contract/port.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";

export const DEFAULT_KNOWN_PORTS: readonly AnyPort[] = [...ENGINE_PORTS, tileColorPort];

export const portsById = (ports: readonly AnyPort[]): ReadonlyMap<string, AnyPort> =>
  new Map(ports.map((port) => [port.id, port]));
