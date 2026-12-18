import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { fillPlugin } from "@any-bingo/plugin-fill/plugin.ts";
import { blocksOfMarkdown, markdownUsingAllSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import { describe, expect, test } from "vite-plus/test";

import { bingoHandout, bingoSlotsOf, type BingoHandoutFacts } from "#/handout.ts";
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

describe("ビンゴのハンドアウトの差し込み口", () => {
  const facts = {
    label: bingoMessages.label,
    size: 5,
    teams: { teamCount: 2, colorOwners: [1, 2] },
  } satisfies BingoHandoutFacts;

  test("全ての差し込み口を使う md も、例外なく変換できる", () => {
    const slots = bingoSlotsOf(facts);
    expect(() => blocksOfMarkdown(markdownUsingAllSlots(slots), slots)).not.toThrow();
  });

  test("本物の handout.md も、例外なく変換できる", () => {
    expect(bingoHandout(facts).length).toBeGreaterThan(0);
  });
});
