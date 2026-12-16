import type { Lattice } from "#/topology/topology.ts";
import type { Placement } from "#/util/geometry.ts";
import type { SplitMix64 } from "#/util/random.ts";

export type LayoutResult = {
  readonly lattice: Lattice;
  readonly present: Uint8Array;
  readonly rects: readonly Placement[];
  readonly contentSlots: number;
};

export type LayoutInput<O> = {
  readonly options: O;
  readonly size: number;
  readonly boardIndex: number;
  readonly rng: SplitMix64;
};

export type LayoutDecl<O> = {
  readonly seedDependent: boolean;
  lattice(input: { readonly options: O; readonly size: number }): Lattice;
  compute(input: LayoutInput<O>): LayoutResult;
};
