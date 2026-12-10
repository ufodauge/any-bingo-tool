import { describe, expect, test } from "vite-plus/test";

import { edgeCell, edgeTrack } from "../edgeGeometry";
import { buildTopology } from "../topology";

const lattice = { width: 3, height: 2 };
const topology = buildTopology(
  lattice,
  new Uint8Array(6).fill(1),
  Array.from({ length: 6 }, (_, i) => ({ x: i % 3, y: Math.floor(i / 3), width: 1, height: 1 })),
);
const V0 = 9;

describe("辺 id と描画位置 (edgeCell)", () => {
  test("横の辺は y < H なら下のマスの上端、y = H なら最下段のマスの下端", () => {
    expect(edgeCell(lattice, 0)).toEqual({ x: 0, y: 0, side: "top" });
    expect(edgeCell(lattice, 1 * 3 + 2)).toEqual({ x: 2, y: 1, side: "top" });
    expect(edgeCell(lattice, 2 * 3 + 0)).toEqual({ x: 0, y: 1, side: "bottom" });
    expect(edgeCell(lattice, 2 * 3 + 2)).toEqual({ x: 2, y: 1, side: "bottom" });
  });

  test("縦の辺は x < W なら右のマスの左端、x = W なら右端のマスの右端", () => {
    expect(edgeCell(lattice, V0)).toEqual({ x: 0, y: 0, side: "left" });
    expect(edgeCell(lattice, V0 + 1 * 4 + 2)).toEqual({ x: 2, y: 1, side: "left" });
    expect(edgeCell(lattice, V0 + 3)).toEqual({ x: 2, y: 0, side: "right" });
    expect(edgeCell(lattice, V0 + 1 * 4 + 3)).toEqual({ x: 2, y: 1, side: "right" });
  });

  test("Topology の辺と整合する: 辺はその側のマスと接していて、マスの edgesOf に含まれる", () => {
    for (let edge = 0; edge < topology.edgeCount; edge++) {
      const { x, y, side } = edgeCell(lattice, edge);
      const key = x + y * lattice.width;
      expect(topology.edgesOf(key)).toContainEqual({ edge, side });
    }
  });

  test("範囲外は throw", () => {
    expect(() => edgeCell(lattice, -1)).toThrow();
    expect(() => edgeCell(lattice, topology.edgeCount)).toThrow();
  });
});

describe("gap トラック上の辺の位置 (edgeTrack)", () => {
  test("横の辺は gap の行・マスの列、縦の辺は gap の列・マスの行に置く", () => {
    expect(edgeTrack(lattice, 0)).toEqual({ column: 2, row: 1, orientation: "horizontal" });
    expect(edgeTrack(lattice, 2 * 3 + 2)).toEqual({ column: 6, row: 5, orientation: "horizontal" });
    expect(edgeTrack(lattice, V0)).toEqual({ column: 1, row: 2, orientation: "vertical" });
    expect(edgeTrack(lattice, V0 + 1 * 4 + 3)).toEqual({
      column: 7,
      row: 4,
      orientation: "vertical",
    });
  });
});
