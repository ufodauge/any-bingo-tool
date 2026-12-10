import * as vb from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { definePlugin, erasePlugin } from "../../plugin/definePlugin";
import { defineKeyedState } from "../keyed";
import { removePaletteColor, resetSections, shouldReset, type ResetEvent } from "../transitions";
import type { Scope } from "../spec";
import { baseStatus } from "./testPlugins";

// 各 scope の状態を 1 つずつ持つ (どれも 2 ボード分の値が入っている)
const scopes: Scope[] = ["round", "tiles", "lattice", "persistent"];
const plugins = scopes.map((scope, i) =>
  erasePlugin(
    definePlugin({
      id: `scope-${scope}`,
      tag: 20 + i,
      label: scope,
      state: defineKeyedState({ keySpace: "tile", scope, valueMax: 8, palette: true }),
    }),
  ),
);

const filled = () => {
  const status = baseStatus();
  for (const { tag } of plugins) {
    status.sections[tag!] = [
      [1, 2],
      [3, 4],
    ];
  }
  return status;
};

const layoutReset = (status: ReturnType<typeof filled>) =>
  resetSections(status, { kind: "layout" }, plugins);

type Case = {
  name: string;
  event: ResetEvent;
  keepRound: boolean;
  /** scope ごとに、(全ボード / 指定ボード / 残す) のどれになるか */
  expected: Record<Scope, "all" | "board" | "keep">;
};

// scope × イベントの表 (round / tiles / lattice / persistent が何で失効するか)
const cases: Case[] = [
  {
    name: "シード変更 (配置はシードに依存しない)",
    event: { kind: "reseed", layoutSeedDependent: false },
    keepRound: false,
    expected: { round: "all", tiles: "keep", lattice: "keep", persistent: "keep" },
  },
  {
    name: "シード変更 + 塗りを残す",
    event: { kind: "reseed", layoutSeedDependent: false },
    keepRound: true,
    expected: { round: "keep", tiles: "keep", lattice: "keep", persistent: "keep" },
  },
  {
    name: "分割が変わるシード変更 (random 系)",
    event: { kind: "reseed", layoutSeedDependent: true },
    keepRound: false,
    expected: { round: "all", tiles: "all", lattice: "keep", persistent: "keep" },
  },
  {
    name: "分割が変わるシード変更 + 塗りを残す (tiles は keep の影響を受けない)",
    event: { kind: "reseed", layoutSeedDependent: true },
    keepRound: true,
    expected: { round: "keep", tiles: "all", lattice: "keep", persistent: "keep" },
  },
  {
    name: "ボード 1 のシード変更",
    event: { kind: "reseed", boardIndex: 1, layoutSeedDependent: true },
    keepRound: false,
    expected: { round: "board", tiles: "board", lattice: "keep", persistent: "keep" },
  },
  {
    name: "盤サイズ・レイアウト変更",
    event: { kind: "layout" },
    keepRound: true, // 塗りを残す設定でも、格子が変わったら意味を失う
    expected: { round: "all", tiles: "all", lattice: "all", persistent: "keep" },
  },
];

describe("scope × イベントのリセット表", () => {
  test.each(cases.map((c) => [c.name, c] as const))("%s", (_name, c) => {
    const before = filled();
    before.core.keepRoundOnReseed = c.keepRound;
    const after = resetSections(before, c.event, plugins);

    for (const [i, scope] of scopes.entries()) {
      const tag = 20 + i;
      const outcome = c.expected[scope];
      expect(after.sections[tag], scope).toEqual(
        outcome === "all"
          ? []
          : outcome === "board"
            ? [
                [1, 2],
                [0, 0],
              ]
            : [
                [1, 2],
                [3, 4],
              ],
      );
      expect(shouldReset(scope, c.event, c.keepRound), scope).toBe(outcome !== "keep");
    }
  });

  test("入力の status は書き換えない", () => {
    const before = filled();
    const snapshot = structuredClone(before);
    layoutReset(before);
    expect(before).toEqual(snapshot);
  });

  test("セクションが無い状態も empty として扱う", () => {
    const after = resetSections(baseStatus(), { kind: "layout" }, plugins);
    expect(
      Object.keys(after.sections)
        .map(Number)
        .toSorted((a, b) => a - b),
    ).toEqual([20, 21, 22]);
  });

  test("reset を持たない状態は empty に戻す", () => {
    const plugin = erasePlugin(
      definePlugin<number>({
        id: "no-reset",
        tag: 30,
        label: "x",
        state: {
          schema: vb.number(),
          empty: () => 0,
          encode: (n, w) => w.byte(n),
          decode: (r) => r.byte("n"),
          scope: "round",
        },
      }),
    );
    const status = baseStatus();
    status.sections[30] = 5;
    expect(resetSections(status, { kind: "layout" }, [plugin]).sections[30]).toBe(0);
  });
});

describe("色の削除 (remapPalette)", () => {
  const paletteAware = plugins[0]!; // round: palette: true
  const noPalette = erasePlugin(
    definePlugin({
      id: "edge-no-palette",
      tag: 40,
      label: "x",
      state: defineKeyedState({ keySpace: "edge", scope: "lattice", valueMax: 3 }),
    }),
  );

  test("消した色は 0 に戻し、後ろの色の番号を 1 つ詰める。パレットからも除く", () => {
    const status = baseStatus();
    status.core.palette = ["#111111", "#222222", "#333333", "#444444"];
    status.sections[paletteAware.tag!] = [[0, 1, 2, 3, 4, 2]];
    status.sections[noPalette.tag!] = [[1, 2, 3]];
    const next = removePaletteColor(status, 1, [paletteAware, noPalette]); // 2 番目の色 (値 2) を消す
    expect(next.core.palette).toEqual(["#111111", "#333333", "#444444"]);
    expect(next.sections[paletteAware.tag!]).toEqual([[0, 1, 0, 2, 3, 0]]);
    // palette: true でない状態は触らない
    expect(next.sections[noPalette.tag!]).toEqual([[1, 2, 3]]);
    expect(status.core.palette).toHaveLength(4);
  });

  test("先頭・末尾の色を消す", () => {
    const status = baseStatus();
    status.core.palette = ["#111111", "#222222", "#333333"];
    status.sections[paletteAware.tag!] = [[1, 2, 3]];
    expect(removePaletteColor(status, 0, [paletteAware]).sections[paletteAware.tag!]).toEqual([
      [0, 1, 2],
    ]);
    expect(removePaletteColor(status, 2, [paletteAware]).sections[paletteAware.tag!]).toEqual([
      [1, 2, 0],
    ]);
  });
});
