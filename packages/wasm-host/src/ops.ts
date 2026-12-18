import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import type { Op } from "@any-bingo/contract/op.ts";
import type { AnyPort } from "@any-bingo/contract/port.ts";
import type { CommandEnvelope } from "@any-bingo/contract/port.ts";
import type { WireEnvelope, WireOp } from "@any-bingo/contract/wire/op.ts";

export type OpRules = {
  readonly stateCapacity: number | undefined;
  readonly hasLocal: boolean;
  readonly commandPorts: ReadonlyMap<string, AnyPort>;
};

const BYTE_MAX = 255;

export const isByteArray = (value: unknown): value is number[] =>
  Array.isArray(value) &&
  value.every((item) => Number.isInteger(item) && item >= 0 && item <= BYTE_MAX);

const commandPortOf = (rules: OpRules, id: string): AnyPort => {
  const port = rules.commandPorts.get(id);
  if (port?.command === undefined) throw new Error(`The port has no command: ${id}`);
  return port;
};

export const opOf = (rules: OpRules, op: WireOp): Op => {
  switch (op.kind) {
    case "set-state":
      if (rules.stateCapacity === undefined || op.bytes.length > rules.stateCapacity) {
        throw new Error(`set-state does not fit in the state capacity: ${op.bytes.length}`);
      }
      return { kind: "set-state", value: op.bytes };
    case "set-local":
      if (!rules.hasLocal) throw new Error("set-local without a local state");
      return { kind: "set-local", value: Array.from(op.bytes) };
    case "relocate-tile":
      return {
        kind: "relocate-tile",
        boardIndex: op.boardIndex,
        from: op.from,
        to: op.to,
      };
    case "command": {
      const port = commandPortOf(rules, op.port);
      return {
        kind: "command",
        port: port.id,
        command: decodeFromBytes(port.command!, op.command),
      };
    }
  }
};

export const opsOf = (rules: OpRules, ops: readonly WireOp[]): Op[] =>
  ops.map((op) => opOf(rules, op));

export const wireEnvelopeOf = (
  ports: ReadonlyMap<string, AnyPort>,
  envelope: CommandEnvelope,
): WireEnvelope | undefined => {
  const codec = ports.get(envelope.port)?.command;
  if (codec === undefined) return undefined;
  try {
    return {
      port: envelope.port,
      command: Uint8Array.from(encodeToBytes(codec, envelope.command)),
      origin: envelope.origin,
    };
  } catch {
    return undefined;
  }
};
