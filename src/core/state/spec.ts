import type { Codec } from "@any-bingo/contract/codec/codec.ts";

export type Scope = "round" | "tiles" | "lattice" | "persistent";

export type StateSpec<S> = {
  readonly codec: Codec<S>;
  readonly empty: () => S;
  readonly scope: Scope;
  readonly reset?: (state: S, boardIndex: number | undefined) => S;
  readonly remapPalette?: (state: S, map: (oldIndex: number) => number) => S;
  readonly coalesce?: boolean;
  readonly keySpace?: "tile" | "edge";
};
