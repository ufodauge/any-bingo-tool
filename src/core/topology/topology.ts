import type { Placement } from "../../libs/forms";

// 盤面の格子・外形・タイル・辺をまとめた読み取り専用の構造。
// 隣接や辺の番号付けをここに集め、塗り・壁などの機能が同じ定義を使えるようにする

export type UnitId = number; // x + y * width
export type EdgeId = number;
export type TileKey = UnitId; // タイルの anchor (左上の単位マス)

export type Lattice = { readonly width: number; readonly height: number };

export type Tile = {
  readonly key: TileKey;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type Side = "top" | "right" | "bottom" | "left";

export type Topology = {
  readonly lattice: Lattice;
  /** 単位マスごとの有無 (0/1) */
  readonly present: Uint8Array;
  /** レイアウトが返した順。中身の割り当て順でもある */
  readonly tiles: readonly Tile[];
  /** 単位マス -> tiles の添字。-1 = 無し */
  readonly tileIndexAt: Int32Array;
  readonly edgeCount: number;
  tileByKey(key: TileKey): Tile | undefined;
  /** 辺で接するタイル。斜めは含めない */
  neighbors(key: TileKey): readonly TileKey[];
  /** タイル外周の辺 */
  edgesOf(key: TileKey): readonly { edge: EdgeId; side: Side }[];
  /** [上 or 左, 下 or 右]。タイルが無いときは -1 */
  edgeSides(edge: EdgeId): readonly [TileKey, TileKey];
  /** 両側が同じタイルでなく、少なくとも片側が存在する */
  isVisibleEdge(edge: EdgeId): boolean;
};

const NO_TILE = -1;

/**
 * 不変条件を検証して Topology を作る。違反は throw。
 * - 各タイルは格子の範囲内の長方形 (Placement は長方形しか表せない)
 * - タイルは存在するマスだけを覆い、互いに重ならない
 * - 存在するマスはどれかのタイルに属する
 */
export const buildTopology = (
  lattice: Lattice,
  present: Uint8Array,
  rects: readonly Placement[],
): Topology => {
  const { width: W, height: H } = lattice;
  if (!Number.isInteger(W) || !Number.isInteger(H) || W < 1 || H < 1) {
    throw new Error(`Invalid lattice: ${W}x${H}`);
  }
  if (present.length !== W * H) {
    throw new Error(`present length ${present.length} does not match ${W}x${H}`);
  }

  const tileIndexAt = new Int32Array(W * H).fill(NO_TILE);
  const tiles: Tile[] = rects.map((r, i) => {
    const { x, y, width, height } = r;
    if (![x, y, width, height].every(Number.isInteger) || width < 1 || height < 1) {
      throw new Error(`Invalid tile #${i}`);
    }
    if (x < 0 || y < 0 || x + width > W || y + height > H) {
      throw new Error(`Tile #${i} is out of the lattice`);
    }
    for (let dy = 0; dy < height; dy++) {
      for (let dx = 0; dx < width; dx++) {
        const u = x + dx + (y + dy) * W;
        if (!present[u]) {
          throw new Error(`Tile #${i} covers an absent unit (${x + dx}, ${y + dy})`);
        }
        if (tileIndexAt[u] !== NO_TILE) {
          throw new Error(`Tile #${i} overlaps tile #${tileIndexAt[u]}`);
        }
        tileIndexAt[u] = i;
      }
    }
    return { key: x + y * W, x, y, width, height };
  });

  for (let u = 0; u < W * H; u++) {
    if (present[u] && tileIndexAt[u] === NO_TILE) {
      throw new Error(`Unit (${u % W}, ${Math.floor(u / W)}) is not covered by any tile`);
    }
  }

  const tileByKeyMap = new Map(tiles.map((t) => [t.key, t]));
  const horizontalCount = (H + 1) * W;
  const edgeCount = horizontalCount + H * (W + 1);

  const keyAt = (x: number, y: number): TileKey => {
    if (x < 0 || y < 0 || x >= W || y >= H) return -1;
    const i = tileIndexAt[x + y * W]!;
    return i === NO_TILE ? -1 : tiles[i]!.key;
  };

  const horizontalEdge = (x: number, y: number): EdgeId => y * W + x;
  const verticalEdge = (x: number, y: number): EdgeId => horizontalCount + y * (W + 1) + x;

  const edgeSides = (edge: EdgeId): readonly [TileKey, TileKey] => {
    if (!Number.isInteger(edge) || edge < 0 || edge >= edgeCount) {
      throw new Error(`Edge out of range: ${edge}`);
    }
    if (edge < horizontalCount) {
      const x = edge % W;
      const y = Math.floor(edge / W);
      return [keyAt(x, y - 1), keyAt(x, y)];
    }
    const e = edge - horizontalCount;
    const x = e % (W + 1);
    const y = Math.floor(e / (W + 1));
    return [keyAt(x - 1, y), keyAt(x, y)];
  };

  const edgesOfTile = (tile: Tile): { edge: EdgeId; side: Side }[] => {
    const result: { edge: EdgeId; side: Side }[] = [];
    for (let dx = 0; dx < tile.width; dx++) {
      result.push({ edge: horizontalEdge(tile.x + dx, tile.y), side: "top" });
      result.push({ edge: horizontalEdge(tile.x + dx, tile.y + tile.height), side: "bottom" });
    }
    for (let dy = 0; dy < tile.height; dy++) {
      result.push({ edge: verticalEdge(tile.x, tile.y + dy), side: "left" });
      result.push({ edge: verticalEdge(tile.x + tile.width, tile.y + dy), side: "right" });
    }
    return result;
  };

  const edgesCache = new Map<TileKey, readonly { edge: EdgeId; side: Side }[]>();
  const neighborsCache = new Map<TileKey, readonly TileKey[]>();

  const edgesOf = (key: TileKey) => {
    const cached = edgesCache.get(key);
    if (cached) return cached;
    const tile = tileByKeyMap.get(key);
    const edges = tile ? edgesOfTile(tile) : [];
    edgesCache.set(key, edges);
    return edges;
  };

  const neighbors = (key: TileKey): readonly TileKey[] => {
    const cached = neighborsCache.get(key);
    if (cached) return cached;
    const found = new Set<TileKey>();
    for (const { edge } of edgesOf(key)) {
      for (const k of edgeSides(edge)) {
        if (k !== -1 && k !== key) found.add(k);
      }
    }
    const result = [...found];
    neighborsCache.set(key, result);
    return result;
  };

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
      return (a !== -1 || b !== -1) && a !== b;
    },
  };
};
