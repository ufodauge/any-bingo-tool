import { describe, expect, test } from "vite-plus/test";

import { topologyWithBigTiles, unitTopology } from "#/__tests__/support.ts";
import { centerSpanOf, centerUnitsOf, tilesTouchingCenter } from "#/board/center.ts";
import { completedLines, keysOfLines, linesOfSquare } from "#/board/lines.ts";
import { touchingTileKeys } from "#/board/neighbors.ts";

const sorted = (keys: readonly number[]) => [...keys].sort((a, b) => a - b);

describe("正方形の列", () => {
  test("3x3 は縦 3・横 3・斜め 2 の 8 本", () => {
    expect(
      linesOfSquare(3)
        .map(({ kind }) => kind)
        .sort(),
    ).toEqual(["anti-diagonal", "column", "column", "column", "diagonal", "row", "row", "row"]);
  });

  test("斜めは左上から右下と、右上から左下の単位マスを通る", () => {
    const keysOf = (kind: string) => linesOfSquare(5).find((line) => line.kind === kind)?.keys;
    expect(keysOf("diagonal")).toEqual([0, 6, 12, 18, 24]);
    expect(keysOf("anti-diagonal")).toEqual([4, 8, 12, 16, 20]);
  });

  test("全部のマスが条件を満たす列だけが完成で、完成した列のマスが集まる", () => {
    const owned = new Set([0, 1, 2, 4, 5]);
    const done = completedLines(linesOfSquare(3), (key) => owned.has(key));
    expect(done.map(({ kind }) => kind)).toEqual(["row"]);
    expect(sorted([...keysOfLines(done)])).toEqual([0, 1, 2]);
  });
});

describe("8 方向の隣接", () => {
  test("単位マスの中央は、角で接するものも含む 8 マスと接する", () => {
    expect(sorted(touchingTileKeys(unitTopology(3), 4))).toEqual([0, 1, 2, 3, 5, 6, 7, 8]);
  });

  test("盤面の角のマスは 3 マスと接する", () => {
    expect(sorted(touchingTileKeys(unitTopology(3), 0))).toEqual([1, 3, 4]);
  });

  test("大きいタイルは、外形に接していれば斜めの角でも隣接とする", () => {
    const topology = topologyWithBigTiles(5, [{ x: 1, y: 1, width: 2, height: 2 }]);
    const touching = sorted(touchingTileKeys(topology, 6));
    expect(touching).toEqual([0, 1, 2, 3, 5, 8, 10, 13, 15, 16, 17, 18]);
  });

  test("大きいタイルの隣のマスから見ると、そのタイルは 1 つとして数える", () => {
    const topology = topologyWithBigTiles(5, [{ x: 1, y: 1, width: 2, height: 2 }]);
    expect(touchingTileKeys(topology, 0).filter((key) => key === 6)).toEqual([6]);
  });
});

describe("中央の 3x3", () => {
  test("奇数の盤面は、中央を中心にした 3x3 の単位マス", () => {
    expect(centerSpanOf(5)).toEqual({ from: 1, to: 3 });
    expect(centerUnitsOf({ width: 5, height: 5 })).toHaveLength(9);
  });

  test("中央の 3x3 に重なるタイルを返す (大きいタイルも 1 つとして)", () => {
    const topology = topologyWithBigTiles(5, [{ x: 2, y: 2, width: 2, height: 2 }]);
    const keys = sorted(tilesTouchingCenter(topology).map(({ key }) => key));
    expect(keys).toEqual([6, 7, 8, 11, 12, 16]);
  });
});
