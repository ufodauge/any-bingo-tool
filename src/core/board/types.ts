import type { Topology } from "../topology/topology";

export type TileContent = {
  readonly pathImage: string;
  readonly url: string;
};

export type BoardData = {
  readonly topology: Topology;
  readonly contents: readonly TileContent[];
};
