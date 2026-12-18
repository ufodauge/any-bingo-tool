import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { fillPlugin } from "@any-bingo/plugin-fill/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { bingoMessages } from "#/messages.ts";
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
  test.each([3, 5, 7])("盤面の大きさ %i でも、例外なく変換できる", (side) => {
    expect(handoutOf(side).length).toBeGreaterThan(0);
  });

  test("先頭は、ルールの名前とアイコンの大見出し", () => {
    expect(handoutOf()[0]).toEqual({
      kind: "heading",
      level: 1,
      text: bingoMessages.label,
      icon: "grid-3x3",
    });
  });

  test("段の帯は持たない", () => {
    expect(Object.keys(bingoPlugin.views ?? {})).not.toContain("guide");
  });
});
