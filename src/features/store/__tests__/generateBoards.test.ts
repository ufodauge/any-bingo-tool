import { describe, expect, test } from "vite-plus/test";

import goldenJson from "./golden/boards.json";
import { generateBoards } from "../generateBoards";
import { boardCases, iconSets, serializeBoards } from "./boardsCases";

// 抽出前の useCells が返していた盤面 (pathImage・rect・position)。
// 乱数の消費順が変わると共有済みの URL が壊れるので、差分が出たらスナップショットを更新せず原因を直す
const golden: Record<string, string[]> = goldenJson;

describe("generateBoards golden", () => {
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
