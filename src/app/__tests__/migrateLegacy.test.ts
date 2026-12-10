import { describe, expect, test } from "vite-plus/test";

import type { LegacyGameStatus } from "../../core/state/legacy/schema";
import { placeRandomRects } from "../../libs/placeRects";
import { SplitMix64 } from "../../libs/random";
import { legacyFixtures } from "../../features/store/__tests__/legacyFixtures";
import legacyGolden from "../../features/store/__tests__/golden/legacyUrls.json";
import { migrateLegacy } from "../migrateLegacy";
import { decodeLegacyJsonStatus, decodeStatus } from "../statusCodec";
import { gameStatusCodec } from "../registry";

// 旧形式の GameStatus は golden/legacyUrls.json (読み込み結果の期待値) をそのまま入力にする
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

// 値が入っているキーだけを書いた疎な指定から、長さ n の行を作る (期待値を手で書くため)
const row = (n: number, at: Record<number, number>): number[] =>
  Array.from({ length: n }, (_, i) => at[i] ?? 0);

// 旧 fixture (Phase 0 で保存した読み込み結果) の移行後の期待値。
// random 系の fixture の marks は行の長さが size² でない (10, 6, 13 / size 5) ので、
// 旧アプリは marks 全体を「全て未塗り」として扱っていた。同じ見た目で開くため fill は空になる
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
  // 9 マスの行は size 7 (49 マス) と合わない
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
    // URL の文字列からも同じ状態に読める (本番の読み込み経路)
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

// random 系の marks は添字が generateRandomRects の返した順。実際のアプリが書く形 (行の長さは size²、
// タイル数を超える分は 0) で、i 番目の矩形の anchor (x + y * size) へ移ることを確かめる。
// 矩形の並びは placeRandomRects を直接呼んだ結果を手で確認してある (下のコメント)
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
    // seed 5 の配置は 5 タイル: (0,0) 3x3, (3,0) 1x1, (3,1) 1x1, (3,2) 1x2, (0,3) 3x1
    // (3x3 + 1 + 1 + 2 + 3 = 16 マス。空きの先頭を順に埋めるので、この並びが i = 0..4)
    // anchor = x + y * 4 -> 0, 3, 7, 11, 12
    const marks = [1, 2, 3, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3]; // 5 番目以降はタイルが無い (旧アプリでも使われない)
    const migrated = migrateLegacy(legacyRandom({}, [marks], 5));
    expect(migrated.sections[10]).toEqual([row(16, { 0: 1, 3: 2, 7: 3, 11: 1, 12: 2 })]);
    expect(migrated.core.layoutTag).toBe(2);
  });

  test("random / seed 12345 / 5x5 / 2 枚 (ボードごとのシード)", () => {
    // 1 枚目 (seed 12345) は 9 タイル:
    //   (0,0) 3x3, (3,0), (4,0), (3,1) 1x2, (4,1) 1x3, (0,3) 3x1, (3,3), (0,4) 2x1, (2,4) 3x1
    //   anchor = x + y * 5 -> 0, 3, 4, 8, 9, 15, 18, 20, 22 (面積の合計 9+1+1+2+3+3+1+2+3 = 25)
    const marks0 = Array.from({ length: 25 }, (_, i) => (i < 9 ? (i % 3) + 1 : 0));
    const marks1 = Array.from({ length: 25 }, (_, i) => (i % 3) + 1);
    const migrated = migrateLegacy(
      legacyRandom(
        { boardSize: 5, boardCount: 2, seedScope: "per-board" },
        [marks0, marks1],
        12345,
      ),
    );
    const [board0, board1] = migrated.sections[10] as number[][];
    expect(board0).toEqual(row(25, { 0: 1, 3: 2, 4: 3, 8: 1, 9: 2, 15: 3, 18: 1, 20: 2, 22: 3 }));

    // 2 枚目は extraBoardSeeds が無いので seed + 1 = 12346 が配置のシード
    const rects1 = placeRandomRects(5, false, new SplitMix64(12346));
    const expected1 = Array.from<number>({ length: 25 }).fill(0);
    rects1.forEach(({ x, y }, i) => {
      expected1[x + y * 5] = (i % 3) + 1;
    });
    expect(board1).toEqual(expected1);
    expect(rects1.length).toBeLessThan(25);
  });

  test("共有シードでは 1 本の乱数列を全ボードで順に使う", () => {
    // 2 枚目の配置は 1 枚目が乱数を使い切ったあとの続き (単独で seed から作った配置とは違う)
    const marks = Array.from({ length: 16 }, (_, i) => (i % 3) + 1);
    const migrated = migrateLegacy(legacyRandom({ boardCount: 2 }, [marks, marks], 5));
    const shared = new SplitMix64(5);
    const first = placeRandomRects(4, false, shared);
    const second = placeRandomRects(4, false, shared);
    const [board0, board1] = migrated.sections[10] as number[][];
    const expectOf = (rects: typeof first) => {
      const r = Array.from<number>({ length: 16 }).fill(0);
      rects.forEach(({ x, y }, i) => {
        r[x + y * 4] = (i % 3) + 1;
      });
      return r;
    };
    expect(board0).toEqual(expectOf(first));
    expect(board1).toEqual(expectOf(second));
  });

  test("random-square / seed 42 / 5x5", () => {
    // 16 タイル。anchor = x + y * 5 の並びは 0,1,2,4,5,9,12,14,15,16,19,20,21,22,23,24
    // ((2,0) と (0,1) と (2,2) は 2x2、あとは 1x1。面積の合計 3*4 + 13 = 25)
    const marks = Array.from({ length: 25 }, (_, i) => (i < 16 ? (i % 3) + 1 : 3));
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

  test("旧アプリが全て未塗りとして扱った marks は空にする", () => {
    // ボード数と marks の本数が違う / 行の長さが size² でない
    const ok = Array.from({ length: 16 }, () => 1);
    expect(migrateLegacy(legacyRandom({ boardCount: 2 }, [ok], 5)).sections[10]).toEqual([]);
    expect(migrateLegacy(legacyRandom({}, [ok.slice(1)], 5)).sections[10]).toEqual([]);
    expect(migrateLegacy(legacyRandom({}, [], 5)).sections[10]).toEqual([]);
    expect(migrateLegacy(legacyRandom({ cellSize: "normal" }, [[1, 1]], 5)).sections[10]).toEqual(
      [],
    );
  });

  test("移行した塗りは v4 を経由しても同じ", () => {
    const marks = Array.from({ length: 25 }, (_, i) => (i < 9 ? (i % 3) + 1 : 0));
    const migrated = migrateLegacy(legacyRandom({ boardSize: 5 }, [marks], 12345));
    const decoded = gameStatusCodec.decode(gameStatusCodec.encode(migrated));
    expect(decoded.sections[10]).toEqual(migrated.sections[10]);
  });
});
