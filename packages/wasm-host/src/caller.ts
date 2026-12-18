import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import type { PluginContext } from "@any-bingo/contract/context.ts";
import { ENGINE_PORTS } from "@any-bingo/contract/context.ts";
import type { AnyPort } from "@any-bingo/contract/port.ts";
import { wireContextCodec, type WireContext } from "@any-bingo/contract/wire/context.ts";
import type { WireEntry } from "@any-bingo/contract/wire/entries.ts";

import { messageOf } from "#/errors.ts";
import type { HealthCell } from "#/health.ts";
import { NO_RESULT, type WasmModule } from "#/module.ts";

export type ErasedContext = PluginContext<unknown, unknown, readonly AnyPort[]>;

export type CallContext = Pick<ErasedContext, "state" | "local" | "read">;

export type EntryCaller = <Req, Res, T>(
  entry: WireEntry<Req, Res>,
  ctx: CallContext,
  request: Req,
  interpret: (response: Res) => T,
) => T | undefined;

const EMPTY_BYTES = new Uint8Array(0);

const stateBytesOf = (state: unknown): Uint8Array =>
  state instanceof Uint8Array ? state : EMPTY_BYTES;

const localBytesOf = (local: unknown): Uint8Array =>
  Array.isArray(local) ? Uint8Array.from(local as number[]) : EMPTY_BYTES;

const concatBytes = (head: Uint8Array, tail: Uint8Array): Uint8Array => {
  const joined = new Uint8Array(head.length + tail.length);
  joined.set(head);
  joined.set(tail, head.length);
  return joined;
};

const queryEntryOf = (ctx: CallContext, port: AnyPort): WireContext["ports"] => {
  try {
    return [{ id: port.id, query: Uint8Array.from(encodeToBytes(port.query, ctx.read(port))) }];
  } catch {
    return [];
  }
};

export const createEntryCaller = (
  module: WasmModule,
  consumed: readonly AnyPort[],
  health: HealthCell,
): EntryCaller => {
  const readable = [...ENGINE_PORTS, ...consumed] as readonly AnyPort[];
  const contexts = new WeakMap<CallContext, Uint8Array>();

  const contextBytesOf = (ctx: CallContext): Uint8Array => {
    const cached = contexts.get(ctx);
    if (cached !== undefined) return cached;
    const bytes = Uint8Array.from(
      encodeToBytes(wireContextCodec, {
        state: stateBytesOf(ctx.state),
        local: localBytesOf(ctx.local),
        ports: readable.flatMap((port) => queryEntryOf(ctx, port)),
      }),
    );
    contexts.set(ctx, bytes);
    return bytes;
  };

  const exchange = (entryNumber: number, request: Uint8Array): Uint8Array | undefined => {
    if (request.length > module.ioCapacity) {
      throw new Error(`The request does not fit in io_capacity: ${request.length}`);
    }
    new Uint8Array(module.memory.buffer, module.ioPointer, module.ioCapacity).set(request);
    const length = module.call(entryNumber, request.length);
    if (length === NO_RESULT) return undefined;
    if (!Number.isInteger(length) || length < 0 || length > module.ioCapacity) {
      throw new Error(`The response length is out of range: ${length}`);
    }
    return new Uint8Array(module.memory.buffer, module.ioPointer, length).slice();
  };

  return (entry, ctx, request, interpret) => {
    if (health.current().kind === "halted") return undefined;
    try {
      const requestBytes = concatBytes(
        contextBytesOf(ctx),
        Uint8Array.from(encodeToBytes(entry.request, request)),
      );
      const responseBytes = exchange(entry.number, requestBytes);
      if (responseBytes === undefined) return undefined;
      return interpret(decodeFromBytes(entry.response, responseBytes));
    } catch (error) {
      const reason = `entry ${entry.number}: ${messageOf(error)}`;
      console.error(`wasm plugin halted (${reason})`, error);
      health.halt(reason);
      return undefined;
    }
  };
};
