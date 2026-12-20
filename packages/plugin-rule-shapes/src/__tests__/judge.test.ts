import { ALLOW, deny } from "@any-bingo/contract/op.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextWith } from "#/__tests__/support.ts";
import { shapesPlugin } from "#/plugin.ts";

describe("お邪魔のマスへの塗り", () => {
  const paintOn = (keys: number[], color: number) => ({
    port: tileColorPort.id,
    command: { kind: "paint", boardIndex: 0, keys, color },
    origin: "fill",
  });

  test("表示だけの設定なら、お邪魔のマスへの塗りは印だけで通す", () => {
    const ctx = contextWith({ obstacles: [[5], []] });
    expect(shapesPlugin.judge?.(ctx, paintOn([4, 5], 1))).toEqual(deny("hint"));
  });

  test("拒む設定なら、お邪魔のマスへの塗りは通さない", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    expect(shapesPlugin.judge?.(ctx, paintOn([5], 1))).toEqual(deny("block"));
  });

  test("お邪魔でないマスへの塗りと、消す塗りは通す", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    expect(shapesPlugin.judge?.(ctx, paintOn([4], 1))).toEqual(ALLOW);
    expect(shapesPlugin.judge?.(ctx, paintOn([5], 0))).toEqual(ALLOW);
  });

  test("塗り以外の命令には口を出さない", () => {
    const ctx = contextWith({ obstacles: [[5], []], enforcement: "block" });
    const reseed = { port: boardPort.id, command: { kind: "reseed", boardIndex: 0 }, origin: "x" };
    expect(shapesPlugin.judge?.(ctx, reseed)).toEqual(ALLOW);
  });
});
