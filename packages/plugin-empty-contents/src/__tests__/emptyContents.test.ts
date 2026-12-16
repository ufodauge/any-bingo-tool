import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { emptyContentsPlugin } from "#/plugin.ts";

const tileAt = (key: number): Tile => ({
  key,
  x: key % 3,
  y: Math.floor(key / 3),
  width: 1,
  height: 1,
});

describe("中身なし", () => {
  const ctx = createHarness({ plugins: [erasePlugin(emptyContentsPlugin)] }).contextFor(
    emptyContentsPlugin,
  );

  test("層は中身で、状態は持たない", () => {
    expect(emptyContentsPlugin.layer).toBe("content");
    expect(emptyContentsPlugin.state).toBeUndefined();
    expect(emptyContentsPlugin.local).toBeUndefined();
  });

  test("どのボードのどのマスも、中身を出さない", () => {
    for (const boardIndex of [0, 1]) {
      for (const key of [0, 4, 8]) {
        expect(
          emptyContentsPlugin.decorateTile?.(ctx, {
            boardIndex,
            tile: tileAt(key),
            tileIndex: key,
          }),
        ).toEqual({ content: { kind: "none" } });
      }
    }
  });
});
