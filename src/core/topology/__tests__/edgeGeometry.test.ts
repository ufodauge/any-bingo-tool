import { buildTopology } from "@any-bingo/contract/topology/topology.ts";
import { describe, expect, test } from "vite-plus/test";

import { edgeTrack } from "#/core/topology/edgeGeometry.ts";

const lattice = { width: 3, height: 2 };
const topology = buildTopology(
  lattice,
  new Uint8Array(6).fill(1),
  Array.from({ length: 6 }, (_, i) => ({ x: i % 3, y: Math.floor(i / 3), width: 1, height: 1 })),
);
const V0 = 9;

const trackOfSide = (x: number, y: number, side: "top" | "bottom" | "left" | "right") => {
  switch (side) {
    case "top":
      return { column: 2 * x + 2, row: 2 * y + 1, orientation: "horizontal" };
    case "bottom":
      return { column: 2 * x + 2, row: 2 * y + 3, orientation: "horizontal" };
    case "left":
      return { column: 2 * x + 1, row: 2 * y + 2, orientation: "vertical" };
    case "right":
      return { column: 2 * x + 3, row: 2 * y + 2, orientation: "vertical" };
  }
};

describe("辺 id と描画位置 (edgeTrack)", () => {
  test("横の辺は y < H なら下のマスの上端、y = H なら最下段のマスの下端", () => {
    expect(edgeTrack(lattice, 0)).toEqual(trackOfSide(0, 0, "top"));
    expect(edgeTrack(lattice, 1 * 3 + 2)).toEqual(trackOfSide(2, 1, "top"));
    expect(edgeTrack(lattice, 2 * 3 + 0)).toEqual(trackOfSide(0, 1, "bottom"));
    expect(edgeTrack(lattice, 2 * 3 + 2)).toEqual(trackOfSide(2, 1, "bottom"));
  });

  test("縦の辺は x < W なら右のマスの左端、x = W なら右端のマスの右端", () => {
    expect(edgeTrack(lattice, V0)).toEqual(trackOfSide(0, 0, "left"));
    expect(edgeTrack(lattice, V0 + 1 * 4 + 2)).toEqual(trackOfSide(2, 1, "left"));
    expect(edgeTrack(lattice, V0 + 3)).toEqual(trackOfSide(2, 0, "right"));
    expect(edgeTrack(lattice, V0 + 1 * 4 + 3)).toEqual(trackOfSide(2, 1, "right"));
  });

  test("Topology の辺と整合する: マスの edgesOf に含まれる辺は、そのマスのその側の位置に描かれる", () => {
    for (let key = 0; key < lattice.width * lattice.height; key++) {
      const x = key % lattice.width;
      const y = Math.floor(key / lattice.width);
      for (const { edge, side } of topology.edgesOf(key)) {
        expect(edgeTrack(lattice, edge)).toEqual(trackOfSide(x, y, side));
      }
    }
  });

  test("範囲外は throw", () => {
    expect(() => edgeTrack(lattice, -1)).toThrow();
    expect(() => edgeTrack(lattice, topology.edgeCount)).toThrow();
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
