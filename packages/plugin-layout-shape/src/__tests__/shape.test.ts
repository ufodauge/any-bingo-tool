import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { buildTopology } from "@any-bingo/contract/topology/topology.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { layoutShapePlugin } from "#/plugin.ts";
import {
  clampShapeSize,
  countPresent,
  fullShape,
  resizeShape,
  setPresent,
  type ShapeState,
} from "#/shape.ts";
import { shapeState } from "#/state.ts";

const bodyOf = (state: ShapeState): number[] => encodeToBytes(shapeState.codec, state);

const randomShape = (rng: SplitMix64): ShapeState => {
  const width = rng.nextInt(3, 10);
  const height = rng.nextInt(3, 10);
  const present = Array.from({ length: width * height }, () => (rng.next() < 0.6 ? 1 : 0));
  present[rng.nextInt(0, present.length)] = 1;
  return { width, height, present };
};

const compute = (shape: ShapeState) =>
  layoutShapePlugin.layout!.compute({
    options: shape,
    size: 7,
    boardIndex: 0,
    rng: new SplitMix64(1),
  });

const topologyOfShape = (shape: ShapeState) => {
  const { lattice, present, rects } = compute(shape);
  return buildTopology(lattice, present, rects);
};

const holey: ShapeState = {
  width: 4,
  height: 3,
  present: [1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
};

const contextWith = (shape: ShapeState) =>
  createHarness({
    plugins: [erasePlugin(layoutShapePlugin)],
    sections: { [3]: shape },
  }).contextFor(layoutShapePlugin);

const tool = layoutShapePlugin.tools![0]!;
const unit = (u: number) => ({ kind: "unit", boardIndex: 0, unit: u }) as const;
const stateWritten = (ops: readonly { kind: string; value?: unknown }[]) =>
  ops.map((op) => (op.kind === "set-state" ? op.value : undefined));

describe("外形の codec", () => {
  test("tag は 3、全体で共有の永続の状態で、既定は 7x7 全マス", () => {
    expect(layoutShapePlugin.tag).toBe(3);
    expect(layoutShapePlugin.slot).toBe("layout");
    expect(shapeState.lifetime).toBe("persistent");
    expect(layoutShapePlugin.layout?.seedDependent).toBe(false);
    expect(shapeState.empty()).toEqual(fullShape(7, 7));
  });

  test("9x9 の本体は 12 byte。先頭は (W-3) | (H-3) << 3、続けて ceil(W*H/8) byte", () => {
    expect(bodyOf(fullShape(9, 9))).toHaveLength(12);
    const body = bodyOf(fullShape(5, 3));
    expect(body[0]).toBe(2 | (0 << 3));
    expect(body).toHaveLength(1 + Math.ceil(15 / 8));
    const one = { ...fullShape(3, 3), present: [1, 0, 0, 0, 0, 0, 0, 0, 0] };
    expect(bodyOf(one)).toEqual([0, 0b1, 0]);
  });

  test("本体の往復 (ランダムな外形を数百回)", () => {
    const rng = new SplitMix64(3);
    for (let n = 0; n < 300; n++) {
      const shape = randomShape(rng);
      const decoded = decodeFromBytes(shapeState.codec, Uint8Array.from(bodyOf(shape)));
      expect(decoded, `case ${n}`).toEqual(shape);
    }
  });

  test("範囲外の大きさ・有効なマスが無い本体は不正", () => {
    const decode = (bytes: number[]) => decodeFromBytes(shapeState.codec, Uint8Array.from(bytes));
    expect(() => decode([0b111, 0xff, 0xff])).toThrow();
    expect(() =>
      decode([0b111000 | 6, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]),
    ).toThrow();
    expect(() => decode([0, 0, 0])).toThrow();
    expect(() => decode([0, 0xff])).toThrow();
  });
});

describe("外形の配置", () => {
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
    const topology = topologyOfShape(shape);
    expect(topology.tiles.map((t) => t.key)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(topology.tileIndexAt[0]).toBe(-1);
    expect(topology.tileIndexAt[11]).toBe(-1);
  });

  test("格子の大きさは配置を計算せず設定から求められる (幅と高さは別々)", () => {
    expect(layoutShapePlugin.layout?.lattice({ options: fullShape(5, 8), size: 7 })).toEqual({
      width: 5,
      height: 8,
    });
  });

  test("全マス有効の外形は、同じ大きさの通常配置と同じタイルを返す", () => {
    const { rects, contentSlots } = compute(fullShape(5, 5));
    expect(contentSlots).toBe(25);
    expect(rects).toEqual(
      Array.from({ length: 25 }, (_, i) => ({
        x: i % 5,
        y: Math.floor(i / 5),
        width: 1,
        height: 1,
      })),
    );
  });

  test("有無を切り替えても、ほかのタイルの位置はずれない", () => {
    const before = topologyOfShape(holey);
    const after = topologyOfShape(setPresent(holey, 6, 0));
    for (const tile of before.tiles) {
      if (tile.key === 6) continue;
      expect(after.tileByKey(tile.key)).toEqual(tile);
    }
    expect(after.tileByKey(6)).toBeUndefined();
    const restored = topologyOfShape(setPresent(setPresent(holey, 6, 0), 6, 1));
    expect(restored.tiles).toEqual(before.tiles);
  });
});

describe("欠けたマスに接する辺と隣接", () => {
  const ring: ShapeState = { width: 3, height: 3, present: [1, 1, 1, 1, 0, 1, 1, 1, 1] };
  const topology = topologyOfShape(ring);

  test("片側だけ存在する辺は見え、両側が欠けた辺は見えない", () => {
    expect(topology.isVisibleEdge(1 * 3 + 1)).toBe(true);
    expect(topology.isVisibleEdge(12 + 1 * 4 + 1)).toBe(true);
    const two = topologyOfShape({
      width: 3,
      height: 3,
      present: [1, 1, 1, 1, 0, 0, 1, 1, 1],
    });
    expect(two.isVisibleEdge(12 + 1 * 4 + 2)).toBe(false);
    expect(two.isVisibleEdge(12 + 1 * 4 + 3)).toBe(false);
    expect(two.isVisibleEdge(12 + 1 * 4 + 1)).toBe(true);
  });

  test("neighbors は存在するタイルだけを返し、欠けたマスを飛ばして越えない", () => {
    expect(topology.neighbors(1).toSorted((a, b) => a - b)).toEqual([0, 2]);
    expect(topology.neighbors(3).toSorted((a, b) => a - b)).toEqual([0, 6]);
    expect(topology.tileByKey(4)).toBeUndefined();
  });
});

describe("外形の編集の関数", () => {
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
    expect(resizeShape(holey, 3, 3).present).toEqual([1, 1, 1, 1, 0, 1, 1, 1, 1]);
    expect(clampShapeSize(20)).toBe(9);
    expect(clampShapeSize(0)).toBe(3);
  });
});

describe("形を編集する道具", () => {
  test("格子の単位マスを対象にし、自分の配置が有効なときだけ使える", () => {
    expect(tool.listensTo).toEqual(["unit"]);
    expect(tool.onlyWhenOwnSlotActive).toBe(true);
  });

  test("押した単位マスが有効なら無効に、無効なら有効にし、その値をドラッグの途中の値として持つ", () => {
    const ctx = contextWith(holey);
    const off = tool.press?.(ctx, unit(0));
    expect(off?.memo).toEqual({ value: 0 });
    expect(stateWritten(off!.ops)).toEqual([setPresent(holey, 0, 0)]);
    const on = tool.press?.(ctx, unit(5));
    expect(on?.memo).toEqual({ value: 1 });
    expect(stateWritten(on!.ops)).toEqual([setPresent(holey, 5, 1)]);
  });

  test("ドラッグで入った単位マスには、押したときに決めた値を書く", () => {
    const ctx = contextWith(holey);
    const step = tool.enter?.(ctx, unit(1), { value: 0 });
    expect(stateWritten(step!.ops)).toEqual([setPresent(holey, 1, 0)]);
    expect(step?.memo).toEqual({ value: 0 });
  });

  test("すでにその値のマスと、最後の 1 マスへの書き込みは、何も起こさない", () => {
    expect(tool.enter?.(contextWith(holey), unit(0), { value: 1 })?.ops).toEqual([]);
    const one: ShapeState = { width: 3, height: 3, present: [0, 0, 0, 0, 1, 0, 0, 0, 0] };
    expect(tool.enter?.(contextWith(one), unit(4), { value: 0 })?.ops).toEqual([]);
  });

  test("単位マス以外の対象は無視する", () => {
    const ctx = contextWith(holey);
    expect(tool.press?.(ctx, { kind: "tile", boardIndex: 0, key: 0 })?.ops).toEqual([]);
  });
});

describe("設定の画面", () => {
  const nodesOf = (shape: ShapeState) =>
    layoutShapePlugin.views!.settings!.render(contextWith(shape));
  const findGrid = (shape: ShapeState) => {
    const [column] = nodesOf(shape);
    if (column?.kind !== "group") throw new Error("column expected");
    return column.children.find((node) => node.kind === "toggle-grid");
  };

  test("外形のマスを、幅の列数で並べた切り替えの格子として宣言する", () => {
    const grid = findGrid(holey);
    expect(grid?.kind === "toggle-grid" && grid.columns).toBe(4);
    expect(grid?.kind === "toggle-grid" && grid.cells.map((c) => c.pressed)).toEqual(
      holey.present.map((v) => v === 1),
    );
  });

  test("格子のマスの意図は、そのマスを有効にする・無効にするのどちらかを指す", () => {
    const grid = findGrid(holey);
    if (grid?.kind !== "toggle-grid") throw new Error("grid expected");
    const ctx = contextWith(holey);
    const { intentToOn, intentToOff } = grid.cells[5]!;
    const write = (intent: typeof intentToOn) =>
      stateWritten(layoutShapePlugin.handleIntent!(ctx, intent, NO_INPUT));
    expect(write(intentToOn)).toEqual([setPresent(holey, 5, 1)]);
    expect(write(intentToOff)).toEqual([]);
  });

  test("幅を変えると、引き継げる有無を残して大きさを変える", () => {
    const ctx = contextWith(holey);
    const ops = layoutShapePlugin.handleIntent!(
      ctx,
      { kind: "set-width" },
      { kind: "number", value: 5 },
    );
    expect(stateWritten(ops)).toEqual([resizeShape(holey, 5, 3)]);
  });

  test("範囲外の大きさは範囲に収め、数でない入力は無視する", () => {
    const ctx = contextWith(holey);
    const big = layoutShapePlugin.handleIntent!(
      ctx,
      { kind: "set-height" },
      { kind: "number", value: 20 },
    );
    expect(stateWritten(big)).toEqual([resizeShape(holey, 4, 9)]);
    expect(layoutShapePlugin.handleIntent!(ctx, { kind: "set-height" }, NO_INPUT)).toEqual([]);
  });

  test("全マスを有効に戻す", () => {
    const ops = layoutShapePlugin.handleIntent!(
      contextWith(holey),
      { kind: "reset-shape" },
      NO_INPUT,
    );
    expect(stateWritten(ops)).toEqual([fullShape(4, 3)]);
  });
});
