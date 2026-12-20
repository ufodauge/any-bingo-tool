import { paletteColor } from "@any-bingo/contract/color.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextWith, declared, markOf } from "#/__tests__/support.ts";
import { shapesMessages } from "#/messages.ts";
import { shapesPlugin } from "#/plugin.ts";
import { NO_EFFECTS } from "#/state.ts";

describe("段の帯", () => {
  const guide = (ctx: ReturnType<typeof contextWith>) => {
    const [node] = shapesPlugin.views?.guide?.(ctx) ?? [];
    if (node?.kind !== "steps") throw new Error("steps node is missing");
    return node;
  };

  test("勝者を選ぶ・置く・確定・終わりの 4 つの段を並べ、勝者を待つ間は先頭が今の段", () => {
    const node = guide(contextWith());
    expect(node.steps.map(({ icon }) => icon)).toEqual(["dot", "square-plus", "dot", "flag"]);
    expect(node.current).toBe(0);
  });

  test("勝者が決まったら置く段が今の段で、両チームの残りの数を並べる", () => {
    const node = guide(contextWith(declared(2, [{ team: 1, boardIndex: 0, key: 3 }])));
    expect(node.current).toBe(1);
    expect(node.steps[node.current]?.quotas).toEqual([
      { tint: paletteColor(2), total: 3, left: 3 },
      { tint: paletteColor(1), total: 2, left: 1 },
    ]);
  });

  test("お邪魔の選択待ちは、終わりの前の段として、今の段になる", () => {
    const pending = {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    };
    const node = guide(contextWith({ obstacles: [[5], []], pending }));
    expect(node.steps.map(({ icon }) => icon)).toEqual([
      "dot",
      "square-plus",
      "dot",
      "mouse-pointer-click",
      "flag",
    ]);
    expect(node.current).toBe(3);
    expect(node.actions).toEqual([]);
    expect(node.steps[node.current]).toMatchObject({
      label: shapesMessages.pickObstacle,
      tint: paletteColor(1),
    });
  });

  test("選択待ちの間は、選べるお邪魔のマスに candidate を出し、ほかのマスを idle で弱める", () => {
    const pending = {
      team: 1,
      effects: { ...NO_EFFECTS, picksLeft: 1 },
      waiting: [],
    };
    const ctx = contextWith({ ...declared(1), obstacles: [[5], []], pending });
    expect(markOf(ctx, 0, 5)).toEqual(["obstacle", "discouraged", "candidate"]);
    expect(markOf(ctx, 0, 6)).toEqual(["idle"]);
  });

  test("勝ちが決まったら、今の段は最後の段で、優勝のチームを示し、操作は新しいゲームだけになる", () => {
    const node = guide(contextWith({ champion: 2 }));
    expect(node.current).toBe(3);
    expect(node.steps[node.current]).toMatchObject({
      label: shapesMessages.champion(2),
      tint: paletteColor(2),
    });
    expect(node.actions).toMatchObject([{ kind: "button", icon: "play" }]);
  });

  test("盤面の見出しには、手番の操作を出さない", () => {
    expect(shapesPlugin.views?.boardHeader?.(contextWith(declared(1)), 0)).toEqual([]);
  });
});
