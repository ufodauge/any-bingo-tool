import { describe, expect, test } from "vite-plus/test";

import { generateBoards } from "../../../features/store/generateBoards";
import { boardCases, iconSets } from "../../../features/store/__tests__/boardsCases";
import { topologyFromCells } from "../fromCells";

// --- 旧 features/store/neighbors.ts の写し (比較の基準。ここ以外では使わない) ---
type OldCell = {
  rect: { width: number; height: number };
  position: { x: number; y: number };
};

const NO_CELL = -1;

const buildOccupancy = (cells: readonly OldCell[], size: number): Int32Array => {
  const occupancy = new Int32Array(size * size).fill(NO_CELL);

  cells.forEach((cell, i) => {
    for (let y = 0; y < cell.rect.height; y++) {
      for (let x = 0; x < cell.rect.width; x++) {
        const gx = cell.position.x + x;
        const gy = cell.position.y + y;
        if (gx < size && gy < size) {
          occupancy[gx + gy * size] = i;
        }
      }
    }
  });

  return occupancy;
};

const buildNeighborIndices = (cells: readonly OldCell[], size: number): number[][] => {
  const occupancy = buildOccupancy(cells, size);

  return cells.map((cell, i) => {
    const neighbors = new Set<number>();
    const { x, y } = cell.position;
    const { width, height } = cell.rect;

    const collect = (gx: number, gy: number) => {
      if (gx < 0 || gy < 0 || gx >= size || gy >= size) {
        return;
      }
      const at = occupancy[gx + gy * size];
      if (at !== NO_CELL && at !== i) {
        neighbors.add(at);
      }
    };

    for (let dx = 0; dx < width; dx++) {
      collect(x + dx, y - 1);
      collect(x + dx, y + height);
    }
    for (let dy = 0; dy < height; dy++) {
      collect(x - 1, y + dy);
      collect(x + width, y + dy);
    }

    return [...neighbors];
  });
};

describe("topology.neighbors は旧 buildNeighborIndices と同じ集合を返す", () => {
  test.each(boardCases.map((c) => [c.key, c] as const))("%s", (_key, c) => {
    const boards = generateBoards({
      iconConfigs: iconSets[c.iconSet],
      boardCount: c.boardCount,
      seed: c.seed,
      boardSeeds: c.boardSeeds,
      size: c.size,
      cellSizeMode: c.cellSizeMode,
      allowSameElementOccurrence: c.allowSameElementOccurrence,
    });

    for (const cells of boards) {
      const topology = topologyFromCells(cells, c.size);
      const old = buildNeighborIndices(cells, c.size);
      cells.forEach((cell, i) => {
        const key = cell.position.x + cell.position.y * c.size;
        const actual = topology.neighbors(key).map((k) => topology.tileIndexAt[k]!);
        expect(new Set(actual)).toEqual(new Set(old[i]));
        expect(actual).toHaveLength(old[i]!.length);
      });
    }
  });
});
