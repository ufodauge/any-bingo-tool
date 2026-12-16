import type { GameStatus } from "@any-bingo/engine/status.ts";
import { describe, expect, test } from "vite-plus/test";

import { statusOf } from "#/app/__tests__/support.tsx";
import { LAYOUT_RANDOM_RECTS_ID, LAYOUT_SHAPE_ID } from "#/app/plugins.ts";
import { builtinRegistry } from "#/app/registry.ts";
import {
  layoutModeOf,
  withBoardCount,
  withBoardSize,
  withDefaultLayout,
  withLayoutMode,
  withRerolledSeed,
  withSeedScope,
  withoutPaletteColor,
} from "#/app/statusEdits.ts";

const tagOf = (id: string): number => builtinRegistry.pluginById(id)!.tag!;

const FILL = tagOf("fill");
const OUTLINE = tagOf("outline");
const WALLS = tagOf("walls");
const CONCEAL = tagOf("conceal");
const SCORE = tagOf("score");
const POINTS = tagOf("custom-points");
const PIECES = tagOf("pieces");
const SHAPE = tagOf(LAYOUT_SHAPE_ID);
const RECTS = tagOf(LAYOUT_RANDOM_RECTS_ID);

const BOARD_COUNT = 2;

const markedBoards = (status: GameStatus, tag: number): boolean[] => {
  const rows = status.sections[tag] as number[][];
  return Array.from({ length: BOARD_COUNT }, (_, i) => (rows[i] ?? []).some((v) => v !== 0));
};

const TWO_BOARDS_MARKED = [
  [1, 2, 0],
  [3, 0, 1],
];

const markedStatus = (edit: (status: GameStatus) => GameStatus = (s) => s): GameStatus =>
  statusOf((status) =>
    edit({
      ...status,
      core: { ...status.core, boardSize: 3, boardCount: 2, seedScope: "per-board", seed: 10 },
      sections: {
        [FILL]: TWO_BOARDS_MARKED,
        [OUTLINE]: TWO_BOARDS_MARKED,
        [WALLS]: TWO_BOARDS_MARKED,
        [CONCEAL]: 3,
        [SCORE]: "size",
        [POINTS]: [5, 6],
        [PIECES]: [[{ key: 0, icon: 1, color: 1 }], [{ key: 2, icon: 0, color: 2 }]],
      },
    }),
  );

describe("種の引き直し", () => {
  test("寿命が round の状態 (塗り・点・キャラ) は、既定では消える", () => {
    const next = withRerolledSeed(markedStatus(), builtinRegistry, undefined, 99);

    expect(next.core.seed).toBe(99);
    expect(markedBoards(next, FILL)).toEqual([false, false]);
    expect(next.sections[POINTS]).toEqual([]);
    expect(next.sections[PIECES]).toEqual([]);
  });

  test("keepRoundOnReseed なら、寿命が round の状態を残す", () => {
    const status = markedStatus((s) => ({ ...s, core: { ...s.core, keepRoundOnReseed: true } }));
    const next = withRerolledSeed(status, builtinRegistry, undefined, 99);

    expect(next.core.seed).toBe(99);
    expect(next.sections[FILL]).toEqual(TWO_BOARDS_MARKED);
    expect(next.sections[POINTS]).toEqual([5, 6]);
    expect(next.sections[PIECES]).toEqual(status.sections[PIECES]);
  });

  test("配置が種に依存しないとき、縁どり (tiles) は残る", () => {
    const next = withRerolledSeed(markedStatus(), builtinRegistry, undefined, 99);

    expect(next.sections[OUTLINE]).toEqual(TWO_BOARDS_MARKED);
  });

  test("配置が種に依存するとき、縁どり (tiles) も消える", () => {
    const status = markedStatus((s) => ({ ...s, core: { ...s.core, layoutTag: RECTS } }));
    const next = withRerolledSeed(status, builtinRegistry, undefined, 99);

    expect(markedBoards(next, OUTLINE)).toEqual([false, false]);
  });

  test("壁 (lattice) と伏せる・数え方 (persistent) は、引き直しでは消えない", () => {
    const next = withRerolledSeed(markedStatus(), builtinRegistry, undefined, 99);

    expect(next.sections[WALLS]).toEqual(TWO_BOARDS_MARKED);
    expect(next.sections[CONCEAL]).toBe(3);
    expect(next.sections[SCORE]).toBe("size");
  });

  test("盤面ごとの種では、引き直した 1 枚の塗りだけが消え、その盤面の種だけが変わる", () => {
    const status = markedStatus((s) => ({
      ...s,
      core: { ...s.core, extraBoardSeeds: [20] },
    }));
    const next = withRerolledSeed(status, builtinRegistry, 1, 99);

    expect(next.core.seed).toBe(10);
    expect(next.core.extraBoardSeeds).toEqual([99]);
    expect(markedBoards(next, FILL)).toEqual([true, false]);
    expect(next.sections[POINTS]).toEqual([5, 0]);
    expect((next.sections[PIECES] as unknown[][]).map((pieces) => pieces.length)).toEqual([1, 0]);
  });

  test("盤面ごとの種で 1 枚目を引き直しても、2 枚目の塗りは残る", () => {
    const status = markedStatus((s) => ({ ...s, core: { ...s.core, extraBoardSeeds: [20] } }));
    const next = withRerolledSeed(status, builtinRegistry, 0, 99);

    expect(next.core.seed).toBe(99);
    expect(next.core.extraBoardSeeds).toEqual([20]);
    expect(markedBoards(next, FILL)).toEqual([false, true]);
  });

  test("種の共有をやめて盤面ごとにすると、2 枚目以降の塗りだけが消える", () => {
    const status = markedStatus((s) => ({ ...s, core: { ...s.core, seedScope: "shared" } }));
    const next = withSeedScope(status, "per-board", builtinRegistry);

    expect(next.core.seedScope).toBe("per-board");
    expect(markedBoards(next, FILL)).toEqual([true, false]);
  });
});

describe("盤面の大きさ・枚数・配置の切り替え", () => {
  test("盤面の大きさを変えると、persistent 以外の状態が消える", () => {
    const next = withBoardSize(markedStatus(), 5, builtinRegistry);

    expect(next.core.boardSize).toBe(5);
    for (const tag of [FILL, OUTLINE, WALLS])
      expect(markedBoards(next, tag)).toEqual([false, false]);
    expect(next.sections[POINTS]).toEqual([]);
    expect(next.sections[PIECES]).toEqual([]);
    expect(next.sections[CONCEAL]).toBe(3);
    expect(next.sections[SCORE]).toBe("size");
  });

  test("盤面の枚数を変えても、状態は消えない", () => {
    const status = markedStatus();
    const next = withBoardCount(status, 1);

    expect(next.core.boardCount).toBe(1);
    expect(next.sections).toBe(status.sections);
  });

  test("格子の大きさが変わらない配置の切り替えでは、状態が残る", () => {
    const status = markedStatus();

    const toRects = withLayoutMode(status, "random-square", builtinRegistry);

    expect(toRects.core.layoutTag).toBe(RECTS);
    expect(toRects.sections[FILL]).toEqual(TWO_BOARDS_MARKED);
    expect(toRects.sections[WALLS]).toEqual(TWO_BOARDS_MARKED);
  });

  test("形の格子が盤面の大きさと違う配置に切り替えると、状態が消える", () => {
    const status = markedStatus((s) => ({
      ...s,
      sections: { ...s.sections, [SHAPE]: { width: 4, height: 3, present: new Array(12).fill(1) } },
    }));

    const next = withLayoutMode(status, "shape", builtinRegistry);

    expect(next.core.layoutTag).toBe(SHAPE);
    expect(markedBoards(next, FILL)).toEqual([false, false]);
    expect(markedBoards(next, WALLS)).toEqual([false, false]);
    expect(next.sections[CONCEAL]).toBe(3);
  });

  test("形が既定のままのとき、形を選ぶと盤面の大きさの全面の形で初期化される", () => {
    const next = withLayoutMode(markedStatus(), "shape", builtinRegistry);

    expect(next.sections[SHAPE]).toMatchObject({ width: 3, height: 3 });
    expect((next.sections[SHAPE] as { present: ArrayLike<number> }).present).toHaveLength(9);
    expect(next.sections[FILL]).toEqual(TWO_BOARDS_MARKED);
  });

  test("正方形のみ / 自由の選択は、ランダム配置の状態 squareOnly に書かれる", () => {
    const status = markedStatus();
    const square = withLayoutMode(status, "random-square", builtinRegistry);
    const free = withLayoutMode(status, "random", builtinRegistry);

    expect(square.sections[RECTS]).toEqual({ squareOnly: true });
    expect(free.sections[RECTS]).toEqual({ squareOnly: false });
    expect(layoutModeOf(square, builtinRegistry)).toBe("random-square");
    expect(layoutModeOf(free, builtinRegistry)).toBe("random");
  });

  test("通常に戻しても、ランダム配置の squareOnly は残る", () => {
    const free = withLayoutMode(markedStatus(), "random", builtinRegistry);
    const back = withLayoutMode(free, "normal", builtinRegistry);

    expect(layoutModeOf(back, builtinRegistry)).toBe("normal");
    expect(back.sections[RECTS]).toEqual({ squareOnly: false });
  });

  test("既定の配置に戻す", () => {
    const free = withLayoutMode(markedStatus(), "random", builtinRegistry);

    expect(layoutModeOf(withDefaultLayout(free, builtinRegistry), builtinRegistry)).toBe("normal");
  });
});

describe("色の削除", () => {
  const palette = [
    { color: "#111111", owner: 1 },
    { color: "#222222", owner: 2 },
    { color: "#333333", owner: 0 },
  ];
  const colored = (): GameStatus =>
    statusOf((status) => ({
      core: { ...status.core, palette },
      sections: {
        [FILL]: [[1, 2, 3, 0]],
        [OUTLINE]: [[3, 2, 1, 0]],
        [WALLS]: [[2, 2, 3, 1]],
        [PIECES]: [
          [
            { key: 0, icon: 0, color: 1 },
            { key: 1, icon: 0, color: 2 },
            { key: 2, icon: 0, color: 3 },
            { key: 3, icon: 0, color: 0 },
          ],
        ],
      },
    }));

  test("消した色は塗り・縁・壁・キャラから外れ、後ろの色の番号が詰まる", () => {
    const next = withoutPaletteColor(colored(), 1, builtinRegistry);

    expect(next.sections[FILL]).toEqual([[1, 0, 2, 0]]);
    expect(next.sections[OUTLINE]).toEqual([[2, 0, 1, 0]]);
    expect(next.sections[WALLS]).toEqual([[0, 0, 2, 1]]);
    expect((next.sections[PIECES] as { color: number }[][])[0]!.map(({ color }) => color)).toEqual([
      1, 0, 2, 0,
    ]);
  });

  test("消した色の持ち主は消え、残った色は自分の持ち主を保つ", () => {
    const next = withoutPaletteColor(colored(), 1, builtinRegistry);

    expect(next.core.palette).toEqual([palette[0], palette[2]]);
    expect(next.core.palette.map(({ owner }) => owner)).toEqual([1, 0]);
  });

  test("先頭の色を消すと、すべての番号が 1 つずつ前に詰まる", () => {
    const next = withoutPaletteColor(colored(), 0, builtinRegistry);

    expect(next.sections[FILL]).toEqual([[0, 1, 2, 0]]);
    expect(next.core.palette.map(({ owner }) => owner)).toEqual([2, 0]);
  });
});
