import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { TeamsQuery } from "@any-bingo/contract/ports/teams.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { fillPlugin } from "@any-bingo/plugin-fill/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { bingoPlugin } from "#/plugin.ts";

const FILL_TAG = 10;
const TEAMS_WITH_TWO_COLORS_FOR_TEAM_ONE: TeamsQuery = { teamCount: 2, colorOwners: [1, 2, 1] };

const unitTile = (side: number, key: number): Tile => ({
  key,
  x: key % side,
  y: Math.floor(key / side),
  width: 1,
  height: 1,
});

const highlightedKeys = (rows: number[][], boardIndex: number, side = 3) => {
  const ctx = createHarness({
    plugins: [erasePlugin(fillPlugin), erasePlugin(bingoPlugin)],
    boards: gridBoards({ size: side, count: 2 }),
    teams: TEAMS_WITH_TWO_COLORS_FOR_TEAM_ONE,
    sections: { [FILL_TAG]: rows },
  }).contextFor(bingoPlugin);
  return Array.from({ length: side * side }, (_, key) => key).filter(
    (key) =>
      bingoPlugin.decorateTile?.(ctx, {
        boardIndex,
        tile: unitTile(side, key),
        tileIndex: key,
      })?.marks?.[0] === "highlight",
  );
};

describe("ビンゴ", () => {
  test("盤面の持ち主のチームの色で揃った横の列を強調する", () => {
    expect(highlightedKeys([[1, 1, 1, 0, 2, 0, 0, 0, 0]], 0)).toEqual([0, 1, 2]);
  });

  test("縦と斜めの列も数える", () => {
    expect(highlightedKeys([[1, 0, 0, 1, 1, 0, 1, 0, 1]], 0)).toEqual([0, 3, 4, 6, 8]);
  });

  test("相手のチームの色が混ざった列は、揃っていても強調しない", () => {
    expect(highlightedKeys([[1, 2, 1, 0, 0, 0, 0, 0, 0]], 0)).toEqual([]);
  });

  test("1 チームが持つ複数の色が混ざっても、そのチームの列として数える", () => {
    expect(highlightedKeys([[1, 3, 1, 0, 0, 0, 0, 0, 0]], 0)).toEqual([0, 1, 2]);
  });

  test("2 枚目の盤面はチーム 2 の色だけで数え、チーム 1 の色の列は強調しない", () => {
    const rows = [[], [2, 2, 2, 1, 1, 1, 0, 0, 0]];
    expect(highlightedKeys(rows, 1)).toEqual([0, 1, 2]);
  });

  test("完成した列が複数あれば、すべてのマスを強調する", () => {
    expect(highlightedKeys([[1, 1, 1, 1, 0, 0, 1, 0, 0]], 0)).toEqual([0, 1, 2, 3, 6]);
  });

  test("5x5 でも 5 マスの列で数える", () => {
    const row = Array.from({ length: 25 }, (_, key) => (key >= 10 && key < 15 ? 1 : 0));
    expect(highlightedKeys([row], 0, 5)).toEqual([10, 11, 12, 13, 14]);
  });
});

describe("ビンゴの宣言", () => {
  test("ルールとして、2 枚の盤面・単位マス・2 チームを条件にする", () => {
    expect(bingoPlugin.slot).toBe("rule");
    expect(bingoPlugin.conditions).toEqual([
      { kind: "board-count", equals: 2 },
      { kind: "unit-cells" },
      { kind: "team-count", equals: 2 },
    ]);
  });
});
