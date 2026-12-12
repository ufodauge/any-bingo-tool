import { describe, expect, test } from "vite-plus/test";

import type { LegacyGameStatus } from "#/core/state/legacy/schema.ts";
import { placeRandomRects } from "#/core/util/squarePacking.ts";
import { SplitMix64 } from "#/core/util/random.ts";
import { legacyFixtures } from "#/features/store/__tests__/legacyFixtures.ts";
import legacyGolden from "#/features/store/__tests__/golden/legacyUrls.json";
import { migrateLegacy } from "#/app/migrateLegacy.ts";
import { decodeLegacyJsonStatus, decodeStatus } from "#/app/statusCodec.ts";
import { gameStatusCodec } from "#/app/codecRegistry.ts";

const golden = legacyGolden as Record<string, LegacyGameStatus>;

const RGB = ["#ff0000", "#00ff00", "#0000ff"];
const PALETTE = ["#fc5f5f", "#5661fb", "#befeee"];

const core = (over: Record<string, unknown>) => ({
  seed: 0,
  extraBoardSeeds: [] as number[],
  boardSize: 7,
  boardCount: 1,
  seedScope: "shared",
  keepRoundOnReseed: false,
  allowSameElementOccurrence: false,
  palette: PALETTE,
  layoutTag: 1,
  ...over,
});

const row = (n: number, at: Record<number, number>): number[] =>
  Array.from({ length: n }, (_, i) => at[i] ?? 0);

const rowOfValuesAtAnchors = (
  length: number,
  anchors: readonly number[],
  valueAt: (tileIndex: number) => number,
): number[] => row(length, Object.fromEntries(anchors.map((anchor, i) => [anchor, valueAt(i)])));

const anchorsOf = (rects: readonly { x: number; y: number }[], size: number): number[] =>
  rects.map(({ x, y }) => x + y * size);

const cycleOneToThree = (i: number): number => (i % 3) + 1;

const expected: Record<string, unknown> = {
  "v3 normal": {
    core: core({ seed: 999999, boardSize: 3 }),
    sections: {
      2: { squareOnly: true },
      10: [[1, 2, 3, 0, 0, 0, 0, 0, 1]],
      11: 0,
      12: "count",
      13: [],
    },
  },
  "v3 random 2 boards painted": {
    core: core({
      seed: 12345,
      extraBoardSeeds: [777],
      boardSize: 5,
      boardCount: 2,
      seedScope: "per-board",
      keepRoundOnReseed: true,
      allowSameElementOccurrence: true,
      layoutTag: 2,
    }),
    sections: { 2: { squareOnly: false }, 10: [], 11: 1, 12: "size", 13: [3, -2] },
  },
  "v3 random-square painted": {
    core: core({
      seed: 42,
      boardSize: 5,
      keepRoundOnReseed: true,
      allowSameElementOccurrence: true,
      layoutTag: 2,
    }),
    sections: { 2: { squareOnly: true }, 10: [], 11: 0, 12: "size", 13: [] },
  },
  "v2 hand-written": {
    core: core({ seed: 5, palette: RGB }),
    sections: { 2: { squareOnly: true }, 10: [], 11: 0, 12: "count", 13: [] },
  },
  "v1 hand-written": {
    core: core({ seed: 12345, boardSize: 5, boardCount: 2, palette: RGB, layoutTag: 2 }),
    sections: { 2: { squareOnly: false }, 10: [], 11: 2, 12: "count", 13: [] },
  },
  "json full": {
    core: core({
      seed: 12345,
      extraBoardSeeds: [777],
      boardSize: 5,
      boardCount: 2,
      seedScope: "per-board",
      keepRoundOnReseed: true,
      allowSameElementOccurrence: true,
      layoutTag: 2,
    }),
    sections: { 2: { squareOnly: false }, 10: [], 11: 1, 12: "size", 13: [3, -2] },
  },
  "json without marks / customPoints": {
    core: core({ seed: 31337, boardSize: 4, palette: ["#fc5f5f"], layoutTag: 2 }),
    sections: { 2: { squareOnly: true }, 10: [], 11: 0, 12: "count", 13: [] },
  },
};

describe("旧 fixture の移行", () => {
  test("期待値の組が fixture と一致する", () => {
    expect(Object.keys(expected).toSorted()).toEqual(legacyFixtures.map((f) => f.name).toSorted());
  });

  test.each(legacyFixtures.map((f) => [f.name, f] as const))("%s", (name, fixture) => {
    expect(migrateLegacy(golden[name]!)).toEqual(expected[name]);
    const loaded =
      fixture.kind === "binary" ? decodeStatus(fixture.raw) : decodeLegacyJsonStatus(fixture.raw);
    expect(loaded).toEqual(expected[name]);
  });

  test("移行した状態は v4 で往復する", () => {
    for (const { name } of legacyFixtures) {
      const migrated = migrateLegacy(golden[name]!);
      const decoded = gameStatusCodec.decode(gameStatusCodec.encode(migrated));
      expect(decoded.core).toEqual(migrated.core);
      expect(gameStatusCodec.encode(decoded)).toEqual(gameStatusCodec.encode(migrated));
    }
  });
});

const legacyRandom = (over: Partial<LegacyGameStatus["mode"]>, marks: number[][], seed: number) =>
  ({
    seed,
    extraBoardSeeds: [],
    mode: {
      pointsCalculate: "count",
      cellSize: "random",
      boardSize: 4,
      boardCount: 1,
      allowSameElementOccurrence: false,
      seedScope: "shared",
      keepMarksOnSeedChange: false,
      ...over,
    },
    color: { default: { hiddenBoardBits: 0 }, colors: PALETTE },
    marks,
    customPoints: [],
  }) satisfies LegacyGameStatus;

describe("random 系の塗りの移行 (marks の添字 -> anchor)", () => {
  test("random / seed 5 / 4x4", () => {
    const anchors = [0, 3, 7, 11, 12];
    const marks = [1, 2, 3, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3];
    const migrated = migrateLegacy(legacyRandom({}, [marks], 5));
    expect(migrated.sections[10]).toEqual([row(16, { 0: 1, 3: 2, 7: 3, 11: 1, 12: 2 })]);
    expect(anchorsOf(placeRandomRects(4, false, new SplitMix64(5)), 4)).toEqual(anchors);
    expect(migrated.core.layoutTag).toBe(2);
  });

  test("random / seed 12345 / 5x5 / 2 枚 (ボードごとのシード)", () => {
    const marks0 = Array.from({ length: 25 }, (_, i) => (i < 9 ? cycleOneToThree(i) : 0));
    const marks1 = Array.from({ length: 25 }, (_, i) => cycleOneToThree(i));
    const migrated = migrateLegacy(
      legacyRandom(
        { boardSize: 5, boardCount: 2, seedScope: "per-board" },
        [marks0, marks1],
        12345,
      ),
    );
    const [board0, board1] = migrated.sections[10] as number[][];
    expect(board0).toEqual(row(25, { 0: 1, 3: 2, 4: 3, 8: 1, 9: 2, 15: 3, 18: 1, 20: 2, 22: 3 }));

    const secondBoardSeed = 12346;
    const rects1 = placeRandomRects(5, false, new SplitMix64(secondBoardSeed));
    expect(board1).toEqual(rowOfValuesAtAnchors(25, anchorsOf(rects1, 5), cycleOneToThree));
    expect(rects1.length).toBeLessThan(25);
  });

  test("共有シードでは 1 本の乱数列を全ボードで順に使う", () => {
    const marks = Array.from({ length: 16 }, (_, i) => cycleOneToThree(i));
    const migrated = migrateLegacy(legacyRandom({ boardCount: 2 }, [marks, marks], 5));
    const shared = new SplitMix64(5);
    const first = placeRandomRects(4, false, shared);
    const second = placeRandomRects(4, false, shared);
    const [board0, board1] = migrated.sections[10] as number[][];
    expect(board0).toEqual(rowOfValuesAtAnchors(16, anchorsOf(first, 4), cycleOneToThree));
    expect(board1).toEqual(rowOfValuesAtAnchors(16, anchorsOf(second, 4), cycleOneToThree));
  });

  test("random-square / seed 42 / 5x5", () => {
    const marks = Array.from({ length: 25 }, (_, i) => (i < 16 ? cycleOneToThree(i) : 3));
    const migrated = migrateLegacy(
      legacyRandom({ cellSize: "random-square", boardSize: 5 }, [marks], 42),
    );
    expect(migrated.sections[10]).toEqual([
      row(25, {
        0: 1,
        1: 2,
        2: 3,
        4: 1,
        5: 2,
        9: 3,
        12: 1,
        14: 2,
        15: 3,
        16: 1,
        19: 2,
        20: 3,
        21: 1,
        22: 2,
        23: 3,
        24: 1,
      }),
    ]);
    expect(migrated.sections[2]).toEqual({ squareOnly: true });
  });

  test("normal は添字がそのまま単位マス id", () => {
    const marks = row(9, { 0: 1, 4: 2, 8: 3 });
    const migrated = migrateLegacy(legacyRandom({ cellSize: "normal", boardSize: 3 }, [marks], 1));
    expect(migrated.sections[10]).toEqual([marks]);
    expect(migrated.core.layoutTag).toBe(1);
  });

  test("ボード数と marks の本数が違う、または行の長さが size² でない marks は空にする", () => {
    const ok = Array.from({ length: 16 }, () => 1);
    expect(migrateLegacy(legacyRandom({ boardCount: 2 }, [ok], 5)).sections[10]).toEqual([]);
    expect(migrateLegacy(legacyRandom({}, [ok.slice(1)], 5)).sections[10]).toEqual([]);
    expect(migrateLegacy(legacyRandom({}, [], 5)).sections[10]).toEqual([]);
    expect(migrateLegacy(legacyRandom({ cellSize: "normal" }, [[1, 1]], 5)).sections[10]).toEqual(
      [],
    );
  });

  test("移行した塗りは v4 を経由しても同じ", () => {
    const marks = Array.from({ length: 25 }, (_, i) => (i < 9 ? cycleOneToThree(i) : 0));
    const migrated = migrateLegacy(legacyRandom({ boardSize: 5 }, [marks], 12345));
    const decoded = gameStatusCodec.decode(gameStatusCodec.encode(migrated));
    expect(decoded.sections[10]).toEqual(migrated.sections[10]);
  });
});
