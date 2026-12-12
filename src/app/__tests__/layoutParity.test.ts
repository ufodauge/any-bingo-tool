import { describe, expect, test } from "vite-plus/test";

import { computeLayouts, topologyOf } from "#/core/plugin/layout.ts";
import { boardCases, iconSets } from "#/features/store/__tests__/boardsCases.ts";
import { generateBoards } from "#/features/store/__tests__/generateBoards.ts";
import { layoutGridPlugin } from "#/plugins/layout-grid/index.ts";
import { layoutRandomRectsPlugin } from "#/plugins/layout-random-rects/index.tsx";

describe("レイアウトプラグインと generateBoards の配置が一致する", () => {
  const cases = boardCases.filter((c) => c.iconSet === "default");

  test.each(cases.map((c) => [c.key, c] as const))("%s", (_key, c) => {
    const generated = generateBoards({
      iconConfigs: iconSets[c.iconSet],
      boardCount: c.boardCount,
      seed: c.seed,
      boardSeeds: c.boardSeeds,
      size: c.size,
      cellSizeMode: c.cellSizeMode,
      allowSameElementOccurrence: c.allowSameElementOccurrence,
    });
    const layouts =
      c.cellSizeMode === "normal"
        ? computeLayouts({
            layout: layoutGridPlugin.layout!,
            options: undefined,
            size: c.size,
            boardCount: c.boardCount,
            seed: c.seed,
            boardSeeds: c.boardSeeds,
          })
        : computeLayouts({
            layout: layoutRandomRectsPlugin.layout!,
            options: { squareOnly: c.cellSizeMode === "random-square" },
            size: c.size,
            boardCount: c.boardCount,
            seed: c.seed,
            boardSeeds: c.boardSeeds,
          });

    layouts.forEach((layout, boardIndex) => {
      expect(
        layout.rects.map(({ x, y, width, height }) => ({
          position: { x, y },
          rect: { width, height },
        })),
      ).toEqual(generated[boardIndex]!.map(({ position, rect }) => ({ position, rect })));
      expect(topologyOf(layout).tiles).toHaveLength(layout.rects.length);
    });
  });
});
