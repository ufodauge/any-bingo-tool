import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { fillPlugin } from "@any-bingo/plugin-fill/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { bingoPlugin } from "#/plugin.ts";

const handoutOf = (side = 5): readonly DocBlock[] =>
  bingoPlugin.views?.handout?.(
    createHarness({
      plugins: [erasePlugin(fillPlugin), erasePlugin(bingoPlugin)],
      boards: gridBoards({ size: side, count: 2 }),
      sections: { 10: [] },
    }).contextFor(bingoPlugin),
  ) ?? [];

describe("ビンゴのハンドアウト", () => {
  test("手番も 1 ラウンドの流れも無いので、その見出しは省く", () => {
    const headings = handoutOf().flatMap((block) =>
      block.kind === "heading" && block.level === 2 ? [block.text] : [],
    );
    expect(headings).toEqual([
      "目的",
      "準備",
      "置ける場所",
      "得点と効果",
      "終わり方",
      "GM がすること",
    ]);
  });

  test("盤面の大きさを、今の大きさで書く", () => {
    expect(JSON.stringify(handoutOf(7))).toContain("今は 7 × 7");
  });

  test("段の帯は持たない", () => {
    expect(Object.keys(bingoPlugin.views ?? {})).not.toContain("guide");
  });
});
