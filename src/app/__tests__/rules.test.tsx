import type { GameStatus } from "@any-bingo/engine/status.ts";
import { boardHeaderViews, guideViews } from "@any-bingo/engine/views.ts";
import { DEFAULT_EFFECT_SETUP } from "@any-bingo/plugin-rule-shapes/effects.ts";
import { shapesMessages } from "@any-bingo/plugin-rule-shapes/messages.ts";
import { DEFAULT_SCORING } from "@any-bingo/plugin-rule-shapes/scoring.ts";
import { ruleKitMessages } from "@any-bingo/rule-kit/messages.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  chooseTool,
  clickOn,
  currentStatus,
  gameWith,
  pressButtonLabelled,
  renderBoard,
  stubBrowser,
  tileAt,
  type Store,
} from "#/app/__tests__/support.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { engineScopeAtom, resolutionAtom } from "#/app/scope.ts";

stubBrowser();

const tagOf = (id: string): number => builtinRegistry.pluginById(id)!.tag!;

const FILL = tagOf("fill");
const SHAPES = tagOf("rule-shapes");

const rowWith = (side: number, painted: Readonly<Record<number, number>>): number[] =>
  Array.from({ length: side * side }, (_, key) => painted[key] ?? 0);

const paintRows = (store: Store): number[][] =>
  (currentStatus(store).sections[FILL] as number[][] | undefined) ?? [];

const pressHeader = (store: Store, boardIndex: number, label: string): void => {
  pressButtonLabelled(store, boardHeaderViews(store.get(engineScopeAtom), boardIndex), label);
};

const pressGuide = (store: Store, label: string): void => {
  pressButtonLabelled(store, guideViews(store.get(engineScopeAtom)), label);
};

/**
 * @example 'data-marks="draft"'
 * @example 'data-marks="obstacle discouraged"'
 * @example '<div class="a" data-marks="highlight" style="">'
 */
const MARKS_ATTRIBUTE = /data-marks="(?<marks>[^"]*)"/g;

const markedTiles = (html: string, mark: string): number =>
  Array.from(html.matchAll(MARKS_ATTRIBUTE)).filter(({ groups }) =>
    groups!.marks!.split(" ").includes(mark),
  ).length;

describe("ビンゴ", () => {
  const bingoGame = (painted: Record<number, number>[]): Store =>
    gameWith((status) => ({
      core: { ...status.core, boardSize: 3, boardCount: 2, ruleTag: tagOf("rule-bingo") },
      sections: { [FILL]: painted.map((row) => rowWith(3, row)) },
    }));

  test("盤面の持ち主のチームの色で 1 列そろうと、その列のマスが強調される", () => {
    const store = bingoGame([
      { 0: 1, 1: 1, 2: 1 },
      { 3: 2, 4: 2, 5: 2 },
    ]);

    expect(markedTiles(renderBoard(store, 0), "highlight")).toBe(3);
    expect(markedTiles(renderBoard(store, 1), "highlight")).toBe(3);
  });

  test("別のチームの色でそろえても、強調されない", () => {
    const store = bingoGame([
      { 0: 2, 1: 2, 2: 2 },
      { 0: 1, 1: 1, 2: 1 },
    ]);

    expect(markedTiles(renderBoard(store, 0), "highlight")).toBe(0);
    expect(markedTiles(renderBoard(store, 1), "highlight")).toBe(0);
  });

  test("持ち主を変えた色 (同じチームの別の色) は、そのチームの列に数えられる", () => {
    const store = gameWith((status) => ({
      core: {
        ...status.core,
        boardSize: 3,
        boardCount: 2,
        ruleTag: tagOf("rule-bingo"),
        palette: [...status.core.palette.slice(0, 2), { color: "#abcdef", owner: 1 }],
      },
      sections: { [FILL]: [rowWith(3, { 0: 1, 1: 3, 2: 1 }), rowWith(3, {})] },
    }));

    expect(markedTiles(renderBoard(store, 0), "highlight")).toBe(3);
  });

  test("斜めにそろっても強調される", () => {
    const store = bingoGame([{ 0: 1, 4: 1, 8: 1 }, {}]);

    expect(markedTiles(renderBoard(store, 0), "highlight")).toBe(3);
  });
});

describe("オセロ風", () => {
  const othelloGame = (): Store => {
    const store = gameWith((status: GameStatus) => ({
      core: { ...status.core, boardSize: 5, ruleTag: tagOf("rule-othello") },
      sections: { [FILL]: [rowWith(5, { 11: 2, 12: 1, 14: 1, 16: 1 })] },
    }));
    chooseTool(store, "rule-othello.place");
    return store;
  };

  test("勝者を選んで置いて確定すると、置いたマスが勝者の色になり、挟んだ相手のマスが返る", () => {
    const store = othelloGame();

    pressGuide(store, ruleKitMessages.declareWinner(2));
    clickOn(store, "rule-othello.place", tileAt(0, 13));
    expect(paintRows(store)[0]![13]).toBe(0);
    pressGuide(store, ruleKitMessages.confirmDraft);

    expect(paintRows(store)[0]!.slice(10, 15)).toEqual([0, 2, 2, 2, 1]);
  });

  test("確定の前の下書きは、盤面の印になり、塗りには入らない", () => {
    const store = othelloGame();
    pressGuide(store, ruleKitMessages.declareWinner(2));

    clickOn(store, "rule-othello.place", tileAt(0, 13));

    expect(markedTiles(renderBoard(store, 0), "draft")).toBe(1);
    expect(paintRows(store)[0]![13]).toBe(0);
  });

  test("下書きのマスをもう一度押すと、置いたマスが外れる", () => {
    const store = othelloGame();
    pressGuide(store, ruleKitMessages.declareWinner(2));
    clickOn(store, "rule-othello.place", tileAt(0, 13));

    clickOn(store, "rule-othello.place", tileAt(0, 13));

    expect(markedTiles(renderBoard(store, 0), "draft")).toBe(0);
  });

  test("勝者の確定のあと、敗者が置いて確定すると、敗者の色で挟んだ相手が返る", () => {
    const store = othelloGame();
    pressGuide(store, ruleKitMessages.declareWinner(2));
    clickOn(store, "rule-othello.place", tileAt(0, 13));
    pressGuide(store, ruleKitMessages.confirmDraft);

    clickOn(store, "rule-othello.place", tileAt(0, 8));
    pressGuide(store, ruleKitMessages.confirmDraft);

    expect(paintRows(store)[0]!.slice(10, 15)).toEqual([0, 2, 1, 2, 1]);
  });
});

describe("形づくり", () => {
  const SIDE = 6;

  const shapesGame = (
    painted: [Record<number, number>, Record<number, number>],
    state: Record<string, unknown> = {},
  ): Store => {
    const store = gameWith((status) => ({
      core: {
        ...status.core,
        boardSize: SIDE,
        boardCount: 2,
        seedScope: "per-board",
        ruleTag: SHAPES,
      },
      sections: {
        [FILL]: painted.map((row) => rowWith(SIDE, row)),
        ...(Object.keys(state).length === 0 ? {} : { [SHAPES]: shapesState(state) }),
      },
    }));
    chooseTool(store, "rule-shapes.place");
    return store;
  };

  const shapesState = (state: Record<string, unknown>) => ({
    turn: { completedRounds: 0, stage: 0, winner: 0, draft: [] },
    enforcement: "hint",
    scoring: DEFAULT_SCORING,
    effectSetup: DEFAULT_EFFECT_SETUP,
    scores: [],
    obstacles: [],
    invincible: [],
    sameIcon: undefined,
    reset: { status: "dormant", holder: 0, rights: [] },
    champion: 0,
    pending: undefined,
    batch: 0,
    log: [],
    ...state,
  });

  const sectionOf = (store: Store) =>
    currentStatus(store).sections[SHAPES] as {
      scores: number[];
      obstacles: number[][];
      invincible: number[][];
      reset: { status: string; holder: number; rights: number[] };
    };

  const playRound = (store: Store, placements: [number, number][]): void => {
    pressGuide(store, ruleKitMessages.declareWinner(1));
    for (const [board, key] of placements) clickOn(store, "rule-shapes.place", tileAt(board, key));
    pressGuide(store, ruleKitMessages.confirmDraft);
  };

  test("2x2 の形ができると 2 点が入り、形に使ったマスは消える", () => {
    const store = shapesGame([{ 0: 1, 1: 1, 6: 1 }, {}]);

    playRound(store, [
      [0, 7],
      [1, 20],
    ]);

    expect(sectionOf(store).scores[0]).toBe(2);
    expect(paintRows(store)[0]!.slice(0, 8)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(paintRows(store)[1]![20]).toBe(2);
  });

  test("ダイヤができると、相手の盤面の同じ位置にお邪魔が置かれ、印が出る", () => {
    const store = shapesGame([{ 8: 1, 13: 1, 15: 1 }, {}]);

    playRound(store, [
      [0, 20],
      [1, 0],
    ]);

    expect(sectionOf(store).scores[0]).toBe(2);
    expect(sectionOf(store).obstacles[1]).toEqual([14]);
    expect(markedTiles(renderBoard(store, 1), "obstacle")).toBe(1);
  });

  test("ホールドができると、中央のマスが無敵になり、消えずに残る", () => {
    const store = shapesGame([{ 0: 1, 2: 1, 6: 1, 7: 1, 8: 1, 12: 1 }, {}]);

    playRound(store, [
      [0, 14],
      [1, 0],
    ]);

    expect(sectionOf(store).invincible[0]).toEqual([7]);
    expect(paintRows(store)[0]![7]).toBe(1);
    expect(markedTiles(renderBoard(store, 0), "invincible")).toBe(1);
  });

  test("点が同じで 15 点に届いたとき、リセット権を渡すボタンが出て、使うと盤面の種だけが変わり、塗りは残る", () => {
    const store = shapesGame([{ 30: 1 }, { 5: 2 }], {
      scores: [16, 16],
      reset: { status: "awaiting-gm", holder: 0, rights: [] },
    });
    const before = currentStatus(store).core;

    pressHeader(store, 0, shapesMessages.grantReset(2));
    expect(sectionOf(store).reset).toMatchObject({ status: "granted", holder: 2, rights: [1, 1] });
    pressHeader(store, 1, shapesMessages.resetBoard(2));

    const { core } = currentStatus(store);
    expect(core.extraBoardSeeds[0]).not.toBe(before.extraBoardSeeds[0]);
    expect(core.seed).toBe(before.seed);
    expect(sectionOf(store).reset.rights).toEqual([1, 0]);
    expect(paintRows(store)[1]![5]).toBe(2);
    expect(paintRows(store)[0]![30]).toBe(1);
  });

  test("ルールを選んでも、条件を満たすまではルールの道具は使えない", () => {
    const store = gameWith((status) => ({
      ...status,
      core: { ...status.core, ruleTag: SHAPES },
    }));

    expect(store.get(resolutionAtom).active.pluginById("rule-shapes")).toBeUndefined();
  });
});
