import type { DocBlock } from "@any-bingo/contract/doc.ts";
import { blocksOfMarkdown, markdownUsingAllSlots } from "@any-bingo/rule-kit/handout/markdown.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextOf, stateOf } from "#/__tests__/support.ts";
import { othelloHandout, othelloSlotsOf, type OthelloHandoutFacts } from "#/handout.ts";
import { othelloMessages } from "#/messages.ts";
import { othelloPlugin } from "#/plugin.ts";

const handoutOf = (scene: Parameters<typeof contextOf>[0] = {}): readonly DocBlock[] =>
  othelloPlugin.views?.handout?.(contextOf(scene)) ?? [];

const flowOf = (blocks: readonly DocBlock[]) =>
  blocks.find((block) => block.kind === "list" && block.ordered);

describe("オセロ風のハンドアウト", () => {
  test.each([5, 7, 9])("盤面の大きさ %i でも、例外なく変換できる", (side) => {
    expect(handoutOf({ side }).length).toBeGreaterThan(1);
  });

  test("先頭は、ルールの名前とアイコンの大見出し", () => {
    expect(handoutOf()[0]).toEqual({
      kind: "heading",
      level: 1,
      text: othelloMessages.label,
      icon: "replace",
    });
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
});

describe("オセロ風のハンドアウトの差し込み口", () => {
  const facts = {
    label: othelloMessages.label,
    size: 7,
    sizes: [5, 7, 9],
    teams: { teamCount: 2, colorOwners: [1, 2] },
    guide: { steps: [], current: 0, actions: [] },
    hasBigTiles: false,
  } satisfies OthelloHandoutFacts;

  test.each([false, true])(
    "全ての差し込み口を使う md も、例外なく変換できる (大きいマス %s)",
    (hasBigTiles) => {
      const slots = othelloSlotsOf({ ...facts, hasBigTiles });
      expect(() => blocksOfMarkdown(markdownUsingAllSlots(slots), slots)).not.toThrow();
    },
  );

  test.each([false, true])(
    "本物の handout.md も、例外なく変換できる (大きいマス %s)",
    (hasBigTiles) => {
      expect(othelloHandout({ ...facts, hasBigTiles }).length).toBeGreaterThan(0);
    },
  );
});
