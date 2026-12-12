import { describe, expect, test } from "vite-plus/test";

import { decodeEdge, edgeCountOf } from "#/core/topology/edgeId.ts";

const lattice = { width: 3, height: 2 };

describe("decodeEdge", () => {
  test("横の辺は (H + 1) * W 本、その後ろに縦の辺 H * (W + 1) 本が続く", () => {
    expect(edgeCountOf(lattice)).toBe(9 + 8);
    expect(decodeEdge(lattice, 8)).toEqual({ orientation: "horizontal", x: 2, y: 2 });
    expect(decodeEdge(lattice, 9)).toEqual({ orientation: "vertical", x: 0, y: 0 });
    expect(decodeEdge(lattice, 16)).toEqual({ orientation: "vertical", x: 3, y: 1 });
  });

  test("範囲外の辺は throw する", () => {
    expect(() => decodeEdge(lattice, -1)).toThrow(/out of range/);
    expect(() => decodeEdge(lattice, 17)).toThrow(/out of range/);
    expect(() => decodeEdge(lattice, 1.5)).toThrow(/out of range/);
  });
});
