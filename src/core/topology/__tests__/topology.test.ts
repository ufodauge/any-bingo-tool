import { describe, expect, test } from "vite-plus/test";

import { buildTopology } from "../topology";

const full = (w: number, h: number) => new Uint8Array(w * h).fill(1);
const unitRects = (w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => ({
    x: i % w,
    y: Math.floor(i / w),
    width: 1,
    height: 1,
  }));

const grid = (w: number, h: number) =>
  buildTopology({ width: w, height: h }, full(w, h), unitRects(w, h));

describe("辺の番号付け", () => {
  test("9x9 で 180 本", () => {
    expect(grid(9, 9).edgeCount).toBe(180);
  });

  test("横の辺は y * W + x、縦の辺は (H + 1) * W + y * (W + 1) + x", () => {
    const t = grid(3, 2);
    // 横: (H + 1) * W = 9 本、縦: H * (W + 1) = 8 本
    expect(t.edgeCount).toBe(17);
    // 横の辺 (x=1, y=1) は (1,0) と (1,1) の間
    expect(t.edgeSides(1 * 3 + 1)).toEqual([1, 4]);
    // 縦の辺 (x=2, y=1) は (1,1) と (2,1) の間
    expect(t.edgeSides(9 + 1 * 4 + 2)).toEqual([4, 5]);
  });

  test("外周の辺は片側が -1", () => {
    const t = grid(3, 2);
    expect(t.edgeSides(0)).toEqual([-1, 0]);
    expect(t.edgeSides(2 * 3 + 2)).toEqual([5, -1]);
    expect(t.edgeSides(9)).toEqual([-1, 0]);
    expect(t.edgeSides(9 + 3)).toEqual([2, -1]);
  });

  test("範囲外の辺は throw", () => {
    expect(() => grid(3, 2).edgeSides(17)).toThrow();
    expect(() => grid(3, 2).edgeSides(-1)).toThrow();
  });
});

describe("edgesOf", () => {
  test("1x1 のタイルは 4 辺", () => {
    const t = grid(3, 3);
    // 中央 (1,1) = key 4
    expect(t.edgesOf(4)).toHaveLength(4);
    expect(new Set(t.edgesOf(4).map((e) => e.side))).toEqual(
      new Set(["top", "right", "bottom", "left"]),
    );
    const top = t.edgesOf(4).find((e) => e.side === "top")!;
    expect(top.edge).toBe(1 * 3 + 1);
    const left = t.edgesOf(4).find((e) => e.side === "left")!;
    expect(left.edge).toBe(4 * 3 + 1 * 4 + 1);
  });

  test("2x3 のタイルは外周 10 辺で、各辺は側ごとの数になる", () => {
    const rects = [
      { x: 0, y: 0, width: 2, height: 3 },
      { x: 2, y: 0, width: 1, height: 3 },
    ];
    const t = buildTopology({ width: 3, height: 3 }, full(3, 3), rects);
    const edges = t.edgesOf(0);
    expect(edges).toHaveLength(10);
    const count = (side: string) => edges.filter((e) => e.side === side).length;
    expect(count("top")).toBe(2);
    expect(count("bottom")).toBe(2);
    expect(count("left")).toBe(3);
    expect(count("right")).toBe(3);
    // 右側の辺はすべてもう一方のタイル (key 2) との境界
    for (const { edge } of edges.filter((e) => e.side === "right")) {
      expect(t.edgeSides(edge)).toEqual([0, 2]);
    }
    expect(t.neighbors(0)).toEqual([2]);
  });

  test("存在しないタイルは空", () => {
    expect(grid(2, 2).edgesOf(99)).toEqual([]);
    expect(grid(2, 2).neighbors(99)).toEqual([]);
  });
});

describe("isVisibleEdge", () => {
  test("タイル内部の辺は見えない", () => {
    const t = buildTopology({ width: 2, height: 2 }, full(2, 2), [
      { x: 0, y: 0, width: 2, height: 2 },
    ]);
    // 内部: 横 (x=0..1, y=1)、縦 (x=1, y=0..1)
    expect(t.isVisibleEdge(1 * 2 + 0)).toBe(false);
    expect(t.isVisibleEdge(1 * 2 + 1)).toBe(false);
    expect(t.isVisibleEdge(6 + 1)).toBe(false);
    expect(t.isVisibleEdge(6 + 1 * 3 + 1)).toBe(false);
    // 外周は見える
    expect(t.isVisibleEdge(0)).toBe(true);
    expect(t.isVisibleEdge(6)).toBe(true);
  });

  test("タイル同士の境界と外周は見える", () => {
    const t = grid(2, 2);
    expect(t.edgeCount).toBe(12);
    for (let e = 0; e < t.edgeCount; e++) expect(t.isVisibleEdge(e)).toBe(true);
  });

  test("両側とも欠けた辺は見えず、片側だけ欠けた辺は見える", () => {
    // 3x1 の中央が欠けている: 存在するのは x=0 と x=2
    const present = Uint8Array.from([1, 0, 1]);
    const t = buildTopology({ width: 3, height: 1 }, present, [
      { x: 0, y: 0, width: 1, height: 1 },
      { x: 2, y: 0, width: 1, height: 1 },
    ]);
    // 横の辺 (x=1, y=0), (x=1, y=1) は両側とも欠け
    expect(t.isVisibleEdge(1)).toBe(false);
    expect(t.isVisibleEdge(3 + 1)).toBe(false);
    // 縦の辺 x=1 (左がタイル 0、右が欠け) は見える
    expect(t.isVisibleEdge(6 + 1)).toBe(true);
    // 縦の辺 x=2 (左が欠け、右がタイル 2) も見える
    expect(t.isVisibleEdge(6 + 2)).toBe(true);
    // 欠けたマスを挟んだ 2 タイルは隣接しない
    expect(t.neighbors(0)).toEqual([]);
  });
});

describe("不変条件違反は throw", () => {
  const lattice = { width: 3, height: 3 };

  test("重なり", () => {
    expect(() =>
      buildTopology(lattice, full(3, 3), [
        { x: 0, y: 0, width: 2, height: 2 },
        { x: 1, y: 1, width: 2, height: 2 },
      ]),
    ).toThrow(/overlaps/);
  });

  test("欠け (存在するマスがどのタイルにも属さない)", () => {
    expect(() => buildTopology(lattice, full(3, 3), unitRects(3, 3).slice(1))).toThrow(
      /not covered/,
    );
  });

  test("範囲外", () => {
    expect(() => buildTopology(lattice, full(3, 3), [{ x: 2, y: 2, width: 2, height: 1 }])).toThrow(
      /out of the lattice/,
    );
    expect(() =>
      buildTopology(lattice, full(3, 3), [{ x: -1, y: 0, width: 1, height: 1 }]),
    ).toThrow(/out of the lattice/);
  });

  test("存在しないマスを覆うタイル", () => {
    const present = full(3, 3);
    present[4] = 0;
    expect(() => buildTopology(lattice, present, unitRects(3, 3))).toThrow(/absent/);
  });

  test("present の長さ違い・大きさ 0 のタイル", () => {
    expect(() => buildTopology(lattice, full(2, 2), [])).toThrow();
    expect(() =>
      buildTopology(lattice, new Uint8Array(9), [{ x: 0, y: 0, width: 0, height: 1 }]),
    ).toThrow();
  });
});
