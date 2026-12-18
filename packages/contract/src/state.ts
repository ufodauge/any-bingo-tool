import type { Codec } from "#/codec/codec.ts";
import type { TileKey } from "#/topology/topology.ts";

export type Lifetime = "round" | "tiles" | "lattice" | "persistent";

export type BoardScope =
  | { readonly kind: "all" }
  | { readonly kind: "board"; readonly index: number };

export type PaletteRemap = (oldNumber: number) => number;

export type TileAt = { readonly boardIndex: number; readonly key: TileKey };

export type TileMove = {
  readonly boardIndex: number;
  readonly from: TileKey;
  readonly to: TileKey;
};

export type TileBoundDecl<S> = {
  occupies(state: S, at: TileAt): boolean;
  relocate(state: S, move: TileMove): S;
};

export type SharedStateDecl<S> = {
  readonly codec: Codec<S>;
  readonly lifetime: Lifetime;
  empty(): S;
  reset?(state: S, scope: BoardScope): S;
  remapPalette?(state: S, remap: PaletteRemap): S;
  readonly tileBound?: TileBoundDecl<S>;
  readonly coalesceRapidWrites?: true;
};

export type LocalPersistence = "device" | "session";

export type LocalStateDecl<L> = {
  readonly persistence: LocalPersistence;
  empty(): L;
  accept(json: unknown): L | undefined;
};

export const resetsEveryBoard = (scope: BoardScope): boolean => scope.kind === "all";

export const resetsBoard = (scope: BoardScope, boardIndex: number): boolean =>
  scope.kind === "all" || scope.index === boardIndex;
