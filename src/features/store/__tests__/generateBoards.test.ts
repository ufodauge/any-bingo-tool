import { describe, expect, test } from "vite-plus/test";

import goldenJson from "#/features/store/__tests__/golden/boards.json";
import { generateBoards } from "#/features/store/__tests__/generateBoards.ts";
import { boardCases, iconSets, serializeBoards } from "#/features/store/__tests__/boardsCases.ts";

const golden: Record<string, string[]> = goldenJson;

describe("generateBoards golden (乱数の消費順が変わると共有済みの URL が壊れるので、差分はスナップショットを更新せず原因を直す)", () => {
  test("ケース数が保存済みと一致する", () => {
    expect(Object.keys(golden)).toHaveLength(boardCases.length);
  });

  test.each(boardCases.map((c) => [c.key, c] as const))("%s", (key, c) => {
    const boards = generateBoards({
      iconConfigs: iconSets[c.iconSet],
      boardCount: c.boardCount,
      seed: c.seed,
      boardSeeds: c.boardSeeds,
      size: c.size,
      cellSizeMode: c.cellSizeMode,
      allowSameElementOccurrence: c.allowSameElementOccurrence,
    });
    expect(serializeBoards(boards)).toEqual(golden[key]);
  });
});
