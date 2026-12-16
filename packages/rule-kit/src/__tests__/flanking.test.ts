import type { TileKey } from "@any-bingo/contract/topology/topology.ts";
import { describe, expect, test } from "vite-plus/test";

import { topologyWithBigTiles, unitTopology } from "#/__tests__/support.ts";
import { flippedTileKeys } from "#/board/flanking.ts";

const teamsFrom = (owned: Readonly<Record<TileKey, number>>) => (key: TileKey) => owned[key] ?? 0;
const sorted = (keys: readonly number[]) => [...keys].sort((a, b) => a - b);

describe("挟み", () => {
  test("置いたマスと自分のマスの間にある相手のマスを返す", () => {
    const flipped = flippedTileKeys({
      topology: unitTopology(5),
      teamOfTile: teamsFrom({ 1: 2, 2: 2, 3: 1 }),
      placed: [0],
      mover: 1,
    });
    expect(sorted(flipped)).toEqual([1, 2]);
  });

  test("相手のマスの先が空きなら返さない", () => {
    const flipped = flippedTileKeys({
      topology: unitTopology(5),
      teamOfTile: teamsFrom({ 1: 2, 2: 2 }),
      placed: [0],
      mover: 1,
    });
    expect(flipped).toEqual([]);
  });

  test("斜めと縦も 8 方向で数える", () => {
    const flipped = flippedTileKeys({
      topology: unitTopology(5),
      teamOfTile: teamsFrom({ 6: 2, 12: 1, 5: 2, 10: 1 }),
      placed: [0],
      mover: 1,
    });
    expect(sorted(flipped)).toEqual([5, 6]);
  });

  test("2 マスを置いた後の盤面で同時に判定する (片方のマスが、もう片方の終点になる)", () => {
    const flipped = flippedTileKeys({
      topology: unitTopology(5),
      teamOfTile: teamsFrom({ 1: 2, 2: 2 }),
      placed: [0, 3],
      mover: 1,
    });
    expect(sorted(flipped)).toEqual([1, 2]);
  });

  test("返したマスは、そこから先の挟みに使わない (連鎖しない)", () => {
    const flipped = flippedTileKeys({
      topology: unitTopology(5),
      teamOfTile: teamsFrom({ 1: 2, 2: 1, 6: 2 }),
      placed: [0],
      mover: 1,
    });
    expect(sorted(flipped)).toEqual([1]);
  });

  test("大きいタイルは、一部だけ挟まれても全体を返す", () => {
    const topology = topologyWithBigTiles(5, [{ x: 1, y: 0, width: 1, height: 2 }]);
    const flipped = flippedTileKeys({
      topology,
      teamOfTile: teamsFrom({ 1: 2, 2: 1 }),
      placed: [0],
      mover: 1,
    });
    expect(flipped).toEqual([1]);
  });

  test("大きいタイルを置いたときは、外形のどの単位マスからも挟みを探す", () => {
    const topology = topologyWithBigTiles(5, [{ x: 0, y: 0, width: 2, height: 2 }]);
    const flipped = flippedTileKeys({
      topology,
      teamOfTile: teamsFrom({ 7: 2, 14: 1, 2: 2, 3: 1 }),
      placed: [0],
      mover: 1,
    });
    expect(sorted(flipped)).toEqual([2]);
  });
});
