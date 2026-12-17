import { describe, expect, test } from "vite-plus/test";

import { definePattern } from "#/board/patterns.ts";
import {
  bulletsOf,
  diagramOfPattern,
  flowListOf,
  handoutOf,
  paragraphOf,
  teamColorsOf,
} from "#/handout/handout.ts";

describe("ハンドアウトの見出し", () => {
  test("見出しは、中身のある節だけを、決まった順で並べる", () => {
    const blocks = handoutOf({
      title: "ルール",
      icon: "hash",
      sections: {
        gm: [paragraphOf("GM")],
        goal: [paragraphOf("目的")],
        flow: [],
      },
    });
    expect(blocks.map((block) => (block.kind === "heading" ? block.text : block.kind))).toEqual([
      "ルール",
      "目的",
      "paragraph",
      "GM がすること",
      "paragraph",
    ]);
  });

  test("先頭は、ルールの名前とアイコンを持つ大見出し", () => {
    expect(handoutOf({ title: "ルール", icon: "hash", sections: {} })).toEqual([
      { kind: "heading", level: 1, text: "ルール", icon: "hash" },
    ]);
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
      "色 1: チーム 1",
      "色 2: チーム 2",
      "色 3: どのチームでもない",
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
