import type { Topology } from "#/core/topology/topology.ts";

type TileContent = {
  readonly pathImage: string;
  readonly url: string | undefined;
};

export type BoardData = {
  readonly topology: Topology;
  readonly contents: readonly TileContent[];
};
