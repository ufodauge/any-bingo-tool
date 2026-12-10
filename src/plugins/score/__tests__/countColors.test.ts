import { describe, expect, test } from "vite-plus/test";

import type { Tile } from "../../../core/topology/topology";
import { countColors } from "../countColors";

const tiles: Tile[] = [
  { key: 0, x: 0, y: 0, width: 1, height: 1 },
  { key: 1, x: 1, y: 0, width: 2, height: 2 },
  { key: 9, x: 0, y: 1, width: 1, height: 1 },
  { key: 10, x: 0, y: 2, width: 3, height: 1 },
];

describe("countColors", () => {
  // key 0 -> 1, key 1 -> 1, key 9 -> 2, key 10 -> 0 (未塗り)
  const row = Array.from({ length: 16 }, () => 0);
  row[0] = 1;
  row[1] = 1;
  row[9] = 2;

  test("マス数はタイル 1 つにつき 1", () => {
    expect(countColors(tiles, row, 2, "count")).toEqual([1, 2, 1]);
  });

  test("面積はタイルの幅 x 高さ", () => {
    expect(countColors(tiles, row, 2, "size")).toEqual([3, 1 + 4, 1]);
  });

  test("パレットに無い番号は数えない。行が短いキーは未塗り", () => {
    expect(countColors(tiles, row, 1, "count")).toEqual([1, 2]);
    expect(countColors(tiles, [], 2, "count")).toEqual([4, 0, 0]);
  });
});
