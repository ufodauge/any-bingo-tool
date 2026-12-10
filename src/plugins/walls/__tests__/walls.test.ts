import { describe, expect, test } from "vite-plus/test";

import { codecPlugins, gameStatusCodec } from "../../../app/codecRegistry";
import { COLORS_MAX } from "../../../core/state/limits";
import { keyCountOf } from "../../../core/state/keyed";
import { createDefaultGameStatus } from "../../../core/state/status";
import { removePaletteColor, resetSections } from "../../../core/state/transitions";
import { buildTopology } from "../../../core/topology/topology";
import { SplitMix64 } from "../../../libs/random";
import { wallsDef } from "../def";
import { isSideOn, menuColor, sideEdges, toggledSideValue } from "../sides";

const spec = wallsDef.state!;
const tag = wallsDef.tag!;

// 3x3 の格子。左上の 2x2 が 1 つの大きいタイル (key 0)、残りは 1x1
const bigTileTopology = () =>
  buildTopology({ width: 3, height: 3 }, new Uint8Array(9).fill(1), [
    { x: 0, y: 0, width: 2, height: 2 },
    { x: 2, y: 0, width: 1, height: 1 },
    { x: 2, y: 1, width: 1, height: 1 },
    { x: 0, y: 2, width: 1, height: 1 },
    { x: 1, y: 2, width: 1, height: 1 },
    { x: 2, y: 2, width: 1, height: 1 },
  ]);

describe("壁の状態", () => {
  test("tag は 21、keySpace は edge、scope は lattice", () => {
    expect(tag).toBe(21);
    expect(spec.keySpace).toBe("edge");
    expect(spec.scope).toBe("lattice");
  });

  test("codec の往復 (辺の本数の行を、ランダムな状態で URL の全体で)", () => {
    const rng = new SplitMix64(21);
    for (let n = 0; n < 200; n++) {
      const size = rng.nextInt(3, 10);
      const boardCount = rng.nextInt(1, 3) as 1 | 2;
      const rate = [0.05, 0.3, 1][rng.nextInt(0, 3)]!;
      const length = keyCountOf({ width: size, height: size }, "edge");
      expect(length).toBe(2 * size * (size + 1));
      const rows = Array.from({ length: rng.nextInt(1, boardCount + 1) }, () =>
        Array.from({ length }, () => (rng.next() < rate ? rng.nextInt(1, COLORS_MAX + 1) : 0)),
      );
      while (rows.length > 0 && rows.at(-1)!.every((v) => v === 0)) rows.pop();
      const status = createDefaultGameStatus(1);
      status.core.boardSize = size;
      status.core.boardCount = boardCount;
      status.core.palette = Array.from({ length: COLORS_MAX }, () => "#123456");
      if (rows.length > 0) status.sections[tag] = rows;
      const decoded = gameStatusCodec.decode(gameStatusCodec.encode(status));
      expect(decoded.sections[tag], `case ${n}`).toEqual(status.sections[tag]);
    }
  });

  test("色の削除 (remapPalette): 消した色は 0、後ろの色は番号を詰める", () => {
    const status = createDefaultGameStatus(1);
    status.core.palette = ["#111111", "#222222", "#333333"];
    status.sections[tag] = [[0, 1, 2, 3, 2, 1]];
    const out = removePaletteColor(status, 1, codecPlugins);
    expect(out.core.palette).toEqual(["#111111", "#333333"]);
    expect(out.sections[tag]).toEqual([[0, 1, 0, 2, 0, 1]]);
  });
});

describe("シード変更・盤サイズ変更でのリセット", () => {
  const filled = () => {
    const status = createDefaultGameStatus(1);
    status.sections[tag] = [
      [1, 0, 2],
      [3, 0, 0],
    ];
    return status;
  };

  test("シード変更では、通常配置 (分割が変わらない) も random 系 (分割が変わる) も残る", () => {
    for (const layoutSeedDependent of [false, true]) {
      for (const keep of [false, true]) {
        const status = filled();
        status.core.keepRoundOnReseed = keep;
        const out = resetSections(status, { kind: "reseed", layoutSeedDependent }, codecPlugins);
        expect(out.sections[tag]).toEqual(status.sections[tag]);
      }
    }
  });

  test("ボード単位のシード変更でも残る", () => {
    const out = resetSections(
      filled(),
      { kind: "reseed", boardIndex: 0, layoutSeedDependent: true },
      codecPlugins,
    );
    expect(out.sections[tag]).toEqual(filled().sections[tag]);
  });

  test("盤サイズ・レイアウトの変更では消える (辺の番号が別物になるため)", () => {
    const out = resetSections(filled(), { kind: "layout" }, codecPlugins);
    expect(out.sections[tag]).toEqual([]);
  });
});

describe("上下左右のトグル", () => {
  const topology = bigTileTopology();

  test("1x1 のタイルは各側 1 本、大きいタイルは各側に辺が並ぶ", () => {
    expect(sideEdges(topology, 0, "top")).toHaveLength(2);
    expect(sideEdges(topology, 0, "left")).toHaveLength(2);
    expect(sideEdges(topology, 8, "top")).toHaveLength(1);
  });

  test("大きいタイルの下側は、その下の 2 本の横の辺 (y = 2)", () => {
    // 横の辺は y * W + x。2x2 の下端は y = 2、x = 0, 1
    expect(sideEdges(topology, 0, "bottom").sort((a, b) => a - b)).toEqual([2 * 3 + 0, 2 * 3 + 1]);
    // 縦の辺は 12 + y * 4 + x。2x2 の右端は x = 2、y = 0, 1
    expect(sideEdges(topology, 0, "right").sort((a, b) => a - b)).toEqual([12 + 2, 12 + 4 + 2]);
  });

  test("その側の辺だけが変わる: 全部その色でなければ全部その色に、全部その色なら全部消す", () => {
    const length = topology.edgeCount;
    let row = Array.from({ length }, () => 0);
    const bottom = sideEdges(topology, 0, "bottom");
    const apply = (edges: number[], color: number) => {
      const value = toggledSideValue(row, edges, color);
      row = row.map((v, i) => (edges.includes(i) ? value : v));
    };

    // 1 本だけ違う色が入っていても、全部その色にそろえる
    row[bottom[0]!] = 2;
    apply(bottom, 1);
    expect(bottom.map((e) => row[e])).toEqual([1, 1]);
    expect(row.filter((v) => v !== 0)).toHaveLength(2);

    // 全部その色なら消える
    apply(bottom, 1);
    expect(bottom.map((e) => row[e])).toEqual([0, 0]);
    expect(row.every((v) => v === 0)).toBe(true);

    // 別の側には影響しない
    apply(sideEdges(topology, 0, "top"), 3);
    expect(row.filter((v) => v !== 0)).toHaveLength(2);
    expect(isSideOn(row, sideEdges(topology, 0, "top"), 3)).toBe(true);
    expect(isSideOn(row, bottom, 3)).toBe(false);
  });

  test("隣のタイルと共有する辺は、どちらのタイルからでも同じ辺", () => {
    // 大きいタイルの右 (x = 2) の辺は、右隣 (key 2) の左側でもある
    expect(sideEdges(topology, 2, "left")).toContain(12 + 2);
    expect(sideEdges(topology, 0, "right")).toContain(12 + 2);
  });

  test("メニューの色: ツールの色、消しゴム・範囲外・未設定ならパレットの 1 色目、パレットが空なら 0", () => {
    expect(menuColor(3, 5)).toBe(3);
    expect(menuColor(0, 5)).toBe(1);
    expect(menuColor(6, 5)).toBe(1);
    expect(menuColor(2, 0)).toBe(0);
  });
});
