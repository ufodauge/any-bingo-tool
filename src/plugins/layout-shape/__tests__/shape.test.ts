import { describe, expect, test } from "vite-plus/test";

import { codecPlugins, gameStatusCodec, latticeOf } from "#/app/codecRegistry.ts";
import { computeLayouts, topologyOf } from "#/core/plugin/layout.ts";
import { createReader, createWriter } from "#/core/state/spec.ts";
import { createDefaultGameStatus } from "#/core/state/status.ts";
import { resetSections } from "#/core/state/transitions.ts";
import { SplitMix64 } from "#/core/util/random.ts";
import { targetCandidates } from "#/plugins/fill-actions/cellActions.ts";
import { layoutGridDef } from "#/plugins/layout-grid/def.ts";
import { layoutShapeDef } from "#/plugins/layout-shape/def.ts";
import {
  clampShapeSize,
  countPresent,
  fullShape,
  resizeShape,
  setPresent,
  type ShapeState,
} from "#/plugins/layout-shape/shape.ts";

const spec = layoutShapeDef.state!;
const tag = layoutShapeDef.tag!;

const bodyOf = (state: ShapeState): number[] => {
  const w = createWriter();
  spec.encode(state, w);
  return w.bytes;
};

const randomShape = (rng: SplitMix64): ShapeState => {
  const width = rng.nextInt(3, 10);
  const height = rng.nextInt(3, 10);
  const present = Array.from({ length: width * height }, () => (rng.next() < 0.6 ? 1 : 0));
  present[rng.nextInt(0, present.length)] = 1;
  return { width, height, present };
};

const shapeStatus = (shape: ShapeState) => {
  const status = createDefaultGameStatus(tag);
  status.sections[tag] = shape;
  return status;
};

describe("外形 mask の codec", () => {
  test("tag は 3、scope は persistent", () => {
    expect(tag).toBe(3);
    expect(spec.scope).toBe("persistent");
    expect(layoutShapeDef.layout?.seedDependent).toBe(false);
  });

  test("9x9 の本体は 12 byte。先頭は (W-1) << 4 | (H-1)、続けて ceil(W*H/8) byte", () => {
    expect(bodyOf(fullShape(9, 9))).toHaveLength(12);
    const body = bodyOf(fullShape(5, 3));
    expect(body[0]).toBe((4 << 4) | 2);
    expect(body).toHaveLength(1 + Math.ceil(15 / 8));
    const one = { ...fullShape(3, 3), present: [1, 0, 0, 0, 0, 0, 0, 0, 0] };
    expect(bodyOf(one)).toEqual([(2 << 4) | 2, 0b1, 0]);
  });

  test("本体の往復 (ランダムな外形を数百回)", () => {
    const rng = new SplitMix64(3);
    for (let n = 0; n < 300; n++) {
      const shape = randomShape(rng);
      const decoded = spec.decode(createReader(Uint8Array.from(bodyOf(shape))));
      expect(decoded, `case ${n}`).toEqual(shape);
    }
  });

  test("URL 全体の往復。既定 (7x7 全マス) のときはセクションを書かない", () => {
    const rng = new SplitMix64(33);
    for (let n = 0; n < 100; n++) {
      const shape = randomShape(rng);
      const decoded = gameStatusCodec.decode(gameStatusCodec.encode(shapeStatus(shape)));
      expect(decoded.sections[tag], `case ${n}`).toEqual(shape);
    }
    const plain = createDefaultGameStatus(1);
    const withDefault = shapeStatus(fullShape(7, 7));
    withDefault.core = { ...plain.core, layoutTag: 1 };
    expect(gameStatusCodec.encode(withDefault)).toEqual(gameStatusCodec.encode(plain));
  });

  test("範囲外の大きさ・有効なマスが無い本体は不正 (そのセクションだけ既定値に戻る)", () => {
    const decode = (bytes: number[]) => spec.decode(createReader(Uint8Array.from(bytes)));
    expect(() => decode([(1 << 4) | 4, 0xff, 0xff])).toThrow();
    expect(() =>
      decode([(9 << 4) | 4, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
    ).toThrow();
    expect(() => decode([(2 << 4) | 2, 0, 0])).toThrow();
    expect(() => decode([(2 << 4) | 2, 0xff])).toThrow();
  });
});

describe("外形 mask のレイアウト", () => {
  const compute = (shape: ShapeState) =>
    layoutShapeDef.layout!.compute({
      options: shape,
      size: 7,
      boardIndex: 0,
      rng: new SplitMix64(1),
    });

  test("存在する単位マスが 1x1 のタイルになり、ラスタ順に並ぶ。中身の数は存在するマスの数", () => {
    const shape: ShapeState = {
      width: 4,
      height: 3,
      present: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0],
    };
    const result = compute(shape);
    expect(result.lattice).toEqual({ width: 4, height: 3 });
    expect(result.contentSlots).toBe(10);
    expect(result.rects).toHaveLength(10);
    expect(result.rects[0]).toEqual({ x: 1, y: 0, width: 1, height: 1 });
    expect(result.rects.at(-1)).toEqual({ x: 2, y: 2, width: 1, height: 1 });
    const topology = topologyOf(result);
    expect(topology.tiles.map((t) => t.key)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(topology.tileIndexAt[0]).toBe(-1);
    expect(topology.tileIndexAt[11]).toBe(-1);
  });

  test("格子の大きさは配置を計算せず設定から求められる (幅と高さは別々)", () => {
    const status = shapeStatus(fullShape(5, 8));
    expect(latticeOf(status)).toEqual({ width: 5, height: 8 });
    expect(latticeOf({ ...status, core: { ...status.core, layoutTag: 1, boardSize: 4 } })).toEqual({
      width: 4,
      height: 4,
    });
  });

  test("全ボードで同じ外形・同じ並びになる (共有の 1 つの状態)", () => {
    const layouts = computeLayouts({
      layout: layoutShapeDef.layout!,
      options: fullShape(4, 3),
      size: 7,
      boardCount: 2,
      seed: 5,
      boardSeeds: undefined,
    });
    expect(layouts[0]).toEqual(layouts[1]);
  });
});

describe("外形の編集", () => {
  const holey: ShapeState = {
    width: 4,
    height: 3,
    present: [1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
  };

  test("有無を切り替えても、ほかのタイルの anchor と位置はずれない", () => {
    const before = topologyOf(compute(holey));
    const after = topologyOf(compute(setPresent(holey, 6, 0)));
    for (const tile of before.tiles) {
      if (tile.key === 6) continue;
      expect(after.tileByKey(tile.key)).toEqual(tile);
    }
    expect(after.tileByKey(6)).toBeUndefined();
    const restored = topologyOf(compute(setPresent(setPresent(holey, 6, 0), 6, 1)));
    expect(restored.tiles).toEqual(before.tiles);
  });

  function compute(shape: ShapeState) {
    return layoutShapeDef.layout!.compute({
      options: shape,
      size: 7,
      boardIndex: 0,
      rng: new SplitMix64(1),
    });
  }

  test("present だけの変更では、塗り・壁・縁どり・キャラの状態を消さない (幅・高さを変えると消す)", () => {
    const status = shapeStatus(holey);
    status.sections[10] = [[1, 2, 3]];
    status.sections[21] = [[0, 1, 0, 2]];
    status.sections[20] = [[0, 1]];
    const reset = resetSections(status, { kind: "layout" }, codecPlugins);
    expect(reset.sections[10]).toEqual([]);
    expect(reset.sections[21]).toEqual([]);
    expect(reset.sections[20]).toEqual([]);
    expect(reset.sections[tag]).toEqual(holey);
  });

  test("setPresent: 変わらないときは同じ参照、最後の 1 マスは消せない", () => {
    expect(setPresent(holey, 0, 1)).toBe(holey);
    const one: ShapeState = { width: 3, height: 3, present: [0, 0, 0, 0, 1, 0, 0, 0, 0] };
    expect(setPresent(one, 4, 0)).toBe(one);
    expect(setPresent(one, 0, 1).present[0]).toBe(1);
    expect(countPresent(setPresent(fullShape(3, 3), 0, 0).present)).toBe(8);
  });

  test("resizeShape: 同じ (x, y) の有無を引き継ぎ、増えた分は有効にする", () => {
    const resized = resizeShape(holey, 5, 4);
    expect(resized.present).toHaveLength(20);
    expect(resized.present[1 + 1 * 5]).toBe(0);
    expect(resized.present[4]).toBe(1);
    expect(resized.present[3 * 5]).toBe(1);
    const cropped = resizeShape(holey, 3, 3);
    expect(cropped.present).toEqual([1, 1, 1, 1, 0, 1, 1, 1, 1]);
    expect(clampShapeSize(20)).toBe(9);
    expect(clampShapeSize(0)).toBe(3);
  });
});

describe("欠けたマスに接する辺と上下左右の塗り", () => {
  const ring: ShapeState = { width: 3, height: 3, present: [1, 1, 1, 1, 0, 1, 1, 1, 1] };
  const topology = topologyOf(
    layoutShapeDef.layout!.compute({
      options: ring,
      size: 7,
      boardIndex: 0,
      rng: new SplitMix64(1),
    }),
  );

  test("isVisibleEdge: 片側だけ存在する辺は見え、両側が欠けた辺は見えない", () => {
    expect(topology.isVisibleEdge(1 * 3 + 1)).toBe(true);
    expect(topology.isVisibleEdge(12 + 1 * 4 + 1)).toBe(true);
    const two = topologyOf(
      layoutShapeDef.layout!.compute({
        options: { width: 3, height: 3, present: [1, 1, 1, 1, 0, 0, 1, 1, 1] },
        size: 7,
        boardIndex: 0,
        rng: new SplitMix64(1),
      }),
    );
    expect(two.isVisibleEdge(12 + 1 * 4 + 2)).toBe(false);
    expect(two.isVisibleEdge(12 + 1 * 4 + 3)).toBe(false);
    expect(two.isVisibleEdge(12 + 1 * 4 + 1)).toBe(true);
  });

  test("neighbors は存在するタイルだけを返し、欠けたマスを飛ばして越えない", () => {
    expect(topology.neighbors(1).toSorted((a, b) => a - b)).toEqual([0, 2]);
    expect(topology.neighbors(3).toSorted((a, b) => a - b)).toEqual([0, 6]);
    expect(topology.tileByKey(4)).toBeUndefined();
  });

  test("上下左右の塗りは欠けたマスを選ばない / ランダムの母集団にも入らない", () => {
    const row = Array.from({ length: 9 }, () => 0);
    const base = {
      overwrite: false,
      row,
      allKeys: topology.tiles.map((t) => t.key),
      color: 1,
    };
    const neighbors = targetCandidates({
      ...base,
      target: "neighbors",
      key: 1,
      neighbors: topology.neighbors(1),
    });
    expect(neighbors.toSorted((a, b) => a - b)).toEqual([0, 2]);
    const random = targetCandidates({
      ...base,
      target: "random",
      key: 1,
      neighbors: topology.neighbors(1),
    });
    expect(random).toHaveLength(8);
    expect(random).not.toContain(4);
  });
});

describe("通常配置との関係", () => {
  test("全マス有効の外形は、同じ大きさの通常配置と同じタイルを返す (中身の数も同じ)", () => {
    const shape = layoutShapeDef.layout!.compute({
      options: fullShape(5, 5),
      size: 5,
      boardIndex: 0,
      rng: new SplitMix64(1),
    });
    const grid = layoutGridDef.layout!.compute({
      options: undefined,
      size: 5,
      boardIndex: 0,
      rng: new SplitMix64(1),
    });
    expect(shape.rects).toEqual(grid.rects);
    expect(shape.contentSlots).toBe(grid.contentSlots);
  });
});
