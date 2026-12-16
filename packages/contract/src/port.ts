import type { Codec } from "#/codec/codec.ts";

export type PortId = string;

export type Port<Q, C> = {
  readonly id: PortId;
  readonly query: Codec<Q>;
  readonly command: Codec<C> | undefined;
};

export type AnyPort = Port<unknown, unknown>;

export type QueryOf<P> = P extends Port<infer Q, unknown> ? Q : never;

export type CommandOf<P> = P extends Port<unknown, infer C> ? C : never;

export const definePort = <Q, C = never>(port: {
  readonly id: PortId;
  readonly query: Codec<Q>;
  readonly command?: Codec<C>;
}): Port<Q, C> => ({ id: port.id, query: port.query, command: port.command });

export type CommandEnvelope = {
  readonly port: PortId;
  readonly command: unknown;
  readonly origin: string;
};

export const commandFor = <Q, C>(port: Port<Q, C>, envelope: CommandEnvelope): C | undefined =>
  envelope.port === port.id ? (envelope.command as C) : undefined;
