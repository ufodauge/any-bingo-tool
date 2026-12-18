import { describe, expect, test } from "vite-plus/test";

import { definePattern } from "#/board/patterns.ts";
import {
  bulletsOf,
  diagramOfPattern,
  flowListOf,
  handoutOf,
  teamColorsOf,
  turnGmBlocks,
} from "#/handout/handout.ts";
import { NO_SLOTS } from "#/handout/markdown.ts";
import { ruleKitMessages } from "#/messages.ts";

describe("ハンドアウトの見出し", () => {
  test("先頭は、ルールの名前とアイコンを持つ大見出しで、続きに md の本文が並ぶ", () => {
    expect(
      handoutOf({
        title: "ルール",
        icon: "hash",
        markdown: "## 目的\n\n勝つ。\n",
        slots: NO_SLOTS,
      }),
    ).toEqual([
      { kind: "heading", level: 1, text: "ルール", icon: "hash" },
      { kind: "heading", level: 2, text: "目的" },
      { kind: "paragraph", text: "勝つ。" },
    ]);
  });

  test("手番のあるルール共通の GM の節は、5 つの項目の箇条書きになる", () => {
    const [list] = turnGmBlocks();
    expect(list?.kind === "list" && list.items).toHaveLength(5);
  });
});

describe("ハンドアウトの部品", () => {
  test("流れの箇条は、段のアイコンと色を持ち、今の段の番号を持つ", () => {
    const list = flowListOf({
      steps: [
        { icon: "dot", label: "選ぶ", quotas: [] },
        { icon: "square-plus", label: "置く", quotas: [], tint: { kind: "palette", number: 2 } },
      ],
      current: 1,
    });
    expect(list).toEqual({
      kind: "list",
      ordered: true,
      current: 1,
      items: [
        { text: "選ぶ", icon: "dot", tint: undefined },
        { text: "置く", icon: "square-plus", tint: { kind: "palette", number: 2 } },
      ],
    });
  });

  test("色の持ち主は、色ごとに 1 行で、持ち主のいない色も書く", () => {
    const list = teamColorsOf({ teamCount: 2, colorOwners: [1, 2, 0] });
    expect(list.kind === "list" && list.items.map(({ text }) => text)).toEqual([
      ruleKitMessages.colorOwner(1, 1),
      ruleKitMessages.colorOwner(2, 2),
      ruleKitMessages.colorOwner(3, 0),
    ]);
  });

  test("形の図は、形の定義のマスと同じ並びを、行ごとにつなげて持つ", () => {
    const [cube] = definePattern("cube", ["#.", "?#"], "fixed").variants;
    expect(diagramOfPattern(cube!, "図")).toEqual({
      label: "図",
      columns: 2,
      cells: ["filled", "vacant", "any", "filled"],
    });
  });

  test("箇条書きは、順序なしの箇条にする", () => {
    expect(bulletsOf(["a"])).toEqual({ kind: "list", ordered: false, items: [{ text: "a" }] });
  });
});
