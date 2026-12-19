import { paletteColor, tokenColor } from "@any-bingo/contract/color.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, TWO_TEAMS_WITH_SPARE_COLOR } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { nextColorInCycle } from "#/cycle.ts";
import { fillPlugin, fillState } from "#/plugin.ts";

const FILL_TAG = 10;
const unitTile = (key: number): Tile => ({
  key,
  x: key % 3,
  y: Math.floor(key / 3),
  width: 1,
  height: 1,
});
const harnessWith = (rows: number[][], paintColor = 0) =>
  createHarness({
    plugins: [erasePlugin(fillPlugin)],
    boards: gridBoards({ size: 3, count: 2 }),
    sections: { [FILL_TAG]: rows },
    locals: { fill: { paintColor } },
  });
const fillContext = (rows: number[][], paintColor = 0) =>
  harnessWith(rows, paintColor).contextFor(fillPlugin);

describe("塗りの見た目", () => {
  test("塗った色をパレットの番号で背景にし、未塗りは何もしない", () => {
    const ctx = fillContext([[0, 2]]);
    const at = (key: number) =>
      fillPlugin.decorateTile?.(ctx, { boardIndex: 0, tile: unitTile(key), tileIndex: key });
    expect(at(1)).toEqual({ background: paletteColor(2) });
    expect(at(0)).toBeUndefined();
  });
});

describe("色送り", () => {
  test("0 から色数まで進んで 0 に戻る (色数 3 なら 4 周期)", () => {
    expect([0, 1, 2, 3].map((v) => nextColorInCycle(v, 3))).toEqual([1, 2, 3, 0]);
  });

  test("クリックしたマスに、次の色で塗る命令を自分のポートへ出す", () => {
    const cycle = fillPlugin.tools?.find((tool) => tool.id === "cycle");
    const ops = cycle?.click?.(fillContext([[0, 3]]), { kind: "tile", boardIndex: 0, key: 1 });
    expect(ops).toEqual([
      {
        kind: "command",
        port: tileColorPort.id,
        command: { kind: "paint", boardIndex: 0, keys: [1], color: 0 },
      },
    ]);
  });
});

describe("ペイント", () => {
  test("押したマスと、ドラッグで入ったマスを、選んだ色で塗る", () => {
    const paint = fillPlugin.tools?.find((tool) => tool.id === "paint");
    const ctx = fillContext([], 2);
    const command = (key: number) => ({
      kind: "command",
      port: tileColorPort.id,
      command: { kind: "paint", boardIndex: 1, keys: [key], color: 2 },
    });
    expect(paint?.press?.(ctx, { kind: "tile", boardIndex: 1, key: 4 }).ops).toEqual([command(4)]);
    expect(paint?.enter?.(ctx, { kind: "tile", boardIndex: 1, key: 5 }, undefined).ops).toEqual([
      command(5),
    ]);
  });

  test("色の選択肢は未塗りとパレットの全色で、選ぶと端末の状態に書く", () => {
    const paint = fillPlugin.tools?.find((tool) => tool.id === "paint");
    const ctx = fillContext([], 1);
    const [swatches] = paint?.options?.(ctx) ?? [];
    expect(swatches).toMatchObject({
      kind: "swatches",
      colors: [tokenColor("unpainted"), paletteColor(1), paletteColor(2), paletteColor(3)],
      selected: 1,
      itemTooltips: false,
    });
    expect(
      fillPlugin.handleIntent?.(ctx, { kind: "choose-paint-color" }, { kind: "number", value: 3 }),
    ).toEqual([{ kind: "set-local", value: { paintColor: 3 } }]);
    expect(fillPlugin.handleIntent?.(ctx, { kind: "choose-paint-color" }, NO_INPUT)).toEqual([]);
  });
});

describe("塗りのポート", () => {
  const provision = fillPlugin.provides?.[0];
  const facts = { boards: gridBoards({ size: 3, count: 2 }), teams: TWO_TEAMS_WITH_SPARE_COLOR };

  test("塗る命令は指定のボードとマスだけを書き換え、色はパレットの色数に丸める", () => {
    const next = provision?.apply(
      [[1]],
      { kind: "paint", boardIndex: 1, keys: [0, 8], color: 7 },
      facts,
    );
    expect(next).toEqual([
      [1, 0, 0, 0, 0, 0, 0, 0, 0],
      [3, 0, 0, 0, 0, 0, 0, 0, 3],
    ]);
  });

  test("問い合わせは塗りの行をそのまま返す", () => {
    const rows = [[0, 1]];
    expect(provision?.query(rows, facts)).toBe(rows);
  });

  test("状態の形式は空のときに書かない形を保つ", () => {
    expect(fillState.empty()).toEqual([]);
  });
});
