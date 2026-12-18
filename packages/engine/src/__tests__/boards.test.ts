import { describe, expect, test } from "vite-plus/test";

import { gridLayoutDecl } from "#/__tests__/support.ts";
import {
  boardsQueryOf,
  computeBoardLayouts,
  computeBoardsQuery,
  contentSlotsOf,
} from "#/boards.ts";
import { deriveBoardSeeds } from "#/status.ts";
import { teamsQueryOf } from "#/teams.ts";

const input = (overrides: Partial<Parameters<typeof computeBoardsQuery<undefined>>[0]> = {}) => ({
  layout: gridLayoutDecl(false),
  options: undefined,
  size: 3,
  perBoardSeed: false,
  contents: "seeded" as const,
  seeds: [11, 11],
  ...overrides,
});

describe("盤面の事実の計算", () => {
  test("配置の計算結果から、盤面ごとの格子・マス・種を持つ問い合わせを作る", () => {
    const query = computeBoardsQuery(input());
    expect(query.size).toBe(3);
    expect(query.perBoardSeed).toBe(false);
    expect(query.contents).toBe("seeded");
    expect(query.boards).toHaveLength(2);
    expect(query.boards[0]).toMatchObject({ lattice: { width: 3, height: 3 }, seed: 11 });
    expect(query.boards[0]?.rects).toHaveLength(9);
  });

  test("種が共通なら、全盤面の種は同じで、盤面ごとなら盤面の種になる", () => {
    expect(computeBoardsQuery(input({ seeds: [4, 9] })).boards.map(({ seed }) => seed)).toEqual([
      4, 4,
    ]);
    expect(
      computeBoardsQuery(input({ perBoardSeed: true, seeds: [4, 9] })).boards.map(
        ({ seed }) => seed,
      ),
    ).toEqual([4, 9]);
  });

  test("共通の種では、1 つの乱数を盤面の順に使い、盤面ごとの種では盤面ごとに乱数を作る", () => {
    const draws: number[] = [];
    const recording = {
      ...gridLayoutDecl(true),
      compute: (layoutInput: Parameters<ReturnType<typeof gridLayoutDecl>["compute"]>[0]) => {
        draws.push(layoutInput.rng.next());
        return gridLayoutDecl(true).compute(layoutInput);
      },
    };
    computeBoardLayouts(input({ layout: recording, seeds: [5, 5] }));
    const shared = [...draws];
    draws.length = 0;
    computeBoardLayouts(input({ layout: recording, perBoardSeed: true, seeds: [5, 5] }));
    expect(shared[0]).toBe(draws[0]);
    expect(shared[1]).not.toBe(draws[1]);
    expect(draws[0]).toBe(draws[1]);
  });

  test("マスの中身の枠の数は、配置の計算結果から取れる", () => {
    const layouts = computeBoardLayouts(input());
    expect(contentSlotsOf(layouts)).toEqual([9, 9]);
    expect(boardsQueryOf(input(), layouts).boards).toHaveLength(2);
  });

  test("盤面ごとの種は、1 枚目が seed、2 枚目以降は追加の種か seed + 番号", () => {
    const core = { seed: 10, extraBoardSeeds: [77], boardCount: 2 as const };
    expect(deriveBoardSeeds({ ...core, seedScope: "per-board" })).toEqual([10, 77]);
    expect(deriveBoardSeeds({ ...core, extraBoardSeeds: [], seedScope: "per-board" })).toEqual([
      10, 11,
    ]);
    expect(deriveBoardSeeds({ ...core, seedScope: "shared" })).toEqual([10, 10]);
  });

  test("チームの問い合わせは、パレットの色の持ち主を並べる", () => {
    expect(
      teamsQueryOf(2, [
        { color: "#000000", owner: 2 },
        { color: "#111111", owner: 0 },
      ]),
    ).toEqual({ teamCount: 2, colorOwners: [2, 0] });
  });
});
