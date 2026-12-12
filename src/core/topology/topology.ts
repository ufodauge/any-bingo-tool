import type { Placement } from "#/core/util/geometry.ts";
import { decodeEdge, edgeCountOf, horizontalEdgeCountOf } from "#/core/topology/edgeId.ts";

type UnitId = number;
export type EdgeId = number;
export type TileKey = UnitId;

export type Lattice = { readonly width: number; readonly height: number };

export type Tile = {
  readonly key: TileKey;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type Side = "top" | "right" | "bottom" | "left";

type TileEdge = { edge: EdgeId; side: Side };

export type Topology = {
  readonly lattice: Lattice;
  readonly present: Uint8Array;
  readonly tiles: readonly Tile[];
  readonly tileIndexAt: Int32Array;
  readonly edgeCount: number;
  tileByKey(key: TileKey): Tile | undefined;
  neighbors(key: TileKey): readonly TileKey[];
  edgesOf(key: TileKey): readonly TileEdge[];
  edgeSides(edge: EdgeId): readonly [TileKey, TileKey];
  isVisibleEdge(edge: EdgeId): boolean;
};

const NO_TILE = -1;
const NO_TILE_KEY = -1;

const assertValidLattice = ({ width, height }: Lattice, present: Uint8Array): void => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error(`Invalid lattice: ${width}x${height}`);
  }
  if (present.length !== width * height) {
    throw new Error(`present length ${present.length} does not match ${width}x${height}`);
  }
};

const assertValidPlacement = (
  { x, y, width, height }: Placement,
  index: number,
  lattice: Lattice,
): void => {
  if (![x, y, width, height].every(Number.isInteger) || width < 1 || height < 1) {
    throw new Error(`Invalid tile #${index}`);
  }
  if (x < 0 || y < 0 || x + width > lattice.width || y + height > lattice.height) {
    throw new Error(`Tile #${index} is out of the lattice`);
  }
};

const unitsOf = ({ x, y, width, height }: Placement): { x: number; y: number }[] =>
  Array.from({ length: width * height }, (_, i) => ({
    x: x + (i % width),
    y: y + Math.floor(i / width),
  }));

const memoizeByKey = <V>(compute: (key: TileKey) => V): ((key: TileKey) => V) => {
  const cache = new Map<TileKey, V>();
  return (key) => {
    if (!cache.has(key)) cache.set(key, compute(key));
    return cache.get(key)!;
  };
};

const edgesOfTile = (
  { x, y, width, height }: Tile,
  horizontalEdge: (x: number, y: number) => EdgeId,
  verticalEdge: (x: number, y: number) => EdgeId,
): TileEdge[] => [
  ...Array.from({ length: width }, (_, dx): TileEdge[] => [
    { edge: horizontalEdge(x + dx, y), side: "top" },
    { edge: horizontalEdge(x + dx, y + height), side: "bottom" },
  ]).flat(),
  ...Array.from({ length: height }, (_, dy): TileEdge[] => [
    { edge: verticalEdge(x, y + dy), side: "left" },
    { edge: verticalEdge(x + width, y + dy), side: "right" },
  ]).flat(),
];

export const buildTopology = (
  lattice: Lattice,
  present: Uint8Array,
  rects: readonly Placement[],
): Topology => {
  assertValidLattice(lattice, present);
  const { width: W, height: H } = lattice;

  const tileIndexAt = new Int32Array(W * H).fill(NO_TILE);
  const tiles: Tile[] = rects.map((rect, i) => {
    assertValidPlacement(rect, i, lattice);
    for (const unit of unitsOf(rect)) {
      const u = unit.x + unit.y * W;
      if (!present[u]) {
        throw new Error(`Tile #${i} covers an absent unit (${unit.x}, ${unit.y})`);
      }
      if (tileIndexAt[u] !== NO_TILE) {
        throw new Error(`Tile #${i} overlaps tile #${tileIndexAt[u]}`);
      }
      tileIndexAt[u] = i;
    }
    const { x, y, width, height } = rect;
    return { key: x + y * W, x, y, width, height };
  });

  const uncovered = present.findIndex(
    (isPresent, u) => isPresent !== 0 && tileIndexAt[u] === NO_TILE,
  );
  if (uncovered !== -1) {
    throw new Error(
      `Unit (${uncovered % W}, ${Math.floor(uncovered / W)}) is not covered by any tile`,
    );
  }

  const tileByKeyMap = new Map(tiles.map((t) => [t.key, t]));
  const horizontalCount = horizontalEdgeCountOf(lattice);
  const edgeCount = edgeCountOf(lattice);

  const keyAt = (x: number, y: number): TileKey => {
    if (x < 0 || y < 0 || x >= W || y >= H) return NO_TILE_KEY;
    const i = tileIndexAt[x + y * W]!;
    return i === NO_TILE ? NO_TILE_KEY : tiles[i]!.key;
  };

  const horizontalEdge = (x: number, y: number): EdgeId => y * W + x;
  const verticalEdge = (x: number, y: number): EdgeId => horizontalCount + y * (W + 1) + x;

  const edgeSides = (edge: EdgeId): readonly [TileKey, TileKey] => {
    const { orientation, x, y } = decodeEdge(lattice, edge);
    return orientation === "horizontal"
      ? [keyAt(x, y - 1), keyAt(x, y)]
      : [keyAt(x - 1, y), keyAt(x, y)];
  };

  const edgesOf = memoizeByKey((key): readonly TileEdge[] => {
    const tile = tileByKeyMap.get(key);
    return tile ? edgesOfTile(tile, horizontalEdge, verticalEdge) : [];
  });

  const neighbors = memoizeByKey((key): readonly TileKey[] => [
    ...new Set(
      edgesOf(key)
        .flatMap(({ edge }) => edgeSides(edge))
        .filter((side) => side !== NO_TILE_KEY && side !== key),
    ),
  ]);

  return {
    lattice,
    present,
    tiles,
    tileIndexAt,
    edgeCount,
    tileByKey: (key) => tileByKeyMap.get(key),
    neighbors,
    edgesOf,
    edgeSides,
    isVisibleEdge: (edge) => {
      const [a, b] = edgeSides(edge);
      return (a !== NO_TILE_KEY || b !== NO_TILE_KEY) && a !== b;
    },
  };
};
