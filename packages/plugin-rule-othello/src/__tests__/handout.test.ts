import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextOf, stateOf } from "#/__tests__/support.ts";
import { othelloHandout, type OthelloHandoutFacts } from "#/handout.ts";
import { othelloPlugin } from "#/plugin.ts";

const handoutOf = (scene: Parameters<typeof contextOf>[0] = {}): readonly DocBlock[] =>
  othelloPlugin.views?.handout?.(contextOf(scene)) ?? [];

const headingsOf = (blocks: readonly DocBlock[]): string[] =>
  blocks.flatMap((block) => (block.kind === "heading" && block.level === 2 ? [block.text] : []));

const textsOf = (blocks: readonly DocBlock[]): string => JSON.stringify(blocks);

const flowOf = (blocks: readonly DocBlock[]) =>
  blocks.find((block) => block.kind === "list" && block.ordered);

describe("オセロ風のハンドアウト", () => {
  test("見出しは、手番のあるルール共通の順で並ぶ", () => {
    expect(headingsOf(handoutOf())).toEqual([
      "目的",
      "準備",
      "1 ラウンドの流れ",
      "置ける場所",
      "得点と効果",
      "終わり方",
      "GM がすること",
    ]);
  });

  test("1 ラウンドの流れは、帯の段と同じ数・同じアイコンで並び、今の段を示す", () => {
    const scene = { state: stateOf({ winner: 1, stage: 0 }) };
    const guide = othelloPlugin.views?.guide?.(contextOf(scene))[0];
    const flow = flowOf(handoutOf(scene));
    if (guide?.kind !== "steps" || flow?.kind !== "list") throw new Error("missing");
    expect(flow.items.map(({ icon }) => icon)).toEqual(guide.steps.map(({ icon }) => icon));
    expect(flow.items.map(({ text }) => text)).toEqual(guide.steps.map(({ label }) => label));
    expect(flow.current).toBe(1);
  });

  test("勝者を待つ間は、流れの先頭の段が今の段になる", () => {
    const flow = flowOf(handoutOf());
    expect(flow?.kind === "list" && flow.current).toBe(0);
  });

  test("盤面の大きさを、今の大きさで書く", () => {
    expect(textsOf(handoutOf({ side: 7 }))).toContain("今は 7 × 7");
  });

  test("色の持ち主を、色ごとに並べる", () => {
    const setup = handoutOf().find((block) => block.kind === "list" && block.items[0]?.tint);
    expect(setup?.kind === "list" && setup.items.map(({ text }) => text).slice(0, 2)).toEqual([
      "色 1: チーム 1",
      "色 2: チーム 2",
    ]);
  });

  test("印を出すだけの設定では押せば置けると書き、拒む設定では置けないと書く", () => {
    expect(textsOf(handoutOf({ state: stateOf({}, "hint") }))).toContain("押せば置ける");
    expect(textsOf(handoutOf({ state: stateOf({}, "block") }))).toContain("押しても置けない");
  });

  test("勝者のボタン・確定・下書きの外し方・元に戻すを、GM がすることに書く", () => {
    const text = textsOf(handoutOf());
    for (const phrase of ["「勝ち」のボタン", "「確定」", "もう一度押すと外れる", "元に戻す"]) {
      expect(text).toContain(phrase);
    }
  });
});

describe("オセロ風のハンドアウトの設定による出し分け", () => {
  const facts = {
    label: "オセロ風",
    size: 8,
    sizes: [6, 8],
    teams: { teamCount: 2, colorOwners: [1, 2] },
    guide: { steps: [], current: 0, actions: [] },
    enforcement: "hint",
    hasBigTiles: false,
  } satisfies OthelloHandoutFacts;

  test("大きいマスがあるときだけ、その項目を書く", () => {
    expect(textsOf(othelloHandout(facts))).not.toContain("大きさの違うマス");
    expect(textsOf(othelloHandout({ ...facts, hasBigTiles: true }))).toContain("大きさの違うマス");
  });

  test("大きさの候補を、すべて書く", () => {
    expect(textsOf(othelloHandout(facts))).toContain("6・8 のどれか");
  });
});
