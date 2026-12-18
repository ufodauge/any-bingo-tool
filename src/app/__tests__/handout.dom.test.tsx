// @vitest-environment jsdom
import { bingoMessages } from "@any-bingo/plugin-rule-bingo/messages.ts";
import { othelloMessages } from "@any-bingo/plugin-rule-othello/messages.ts";
import { shapesMessages } from "@any-bingo/plugin-rule-shapes/messages.ts";
import { SHAPE_IDS, SHAPE_PATTERNS } from "@any-bingo/plugin-rule-shapes/shapes.ts";
import { ruleKitMessages } from "@any-bingo/rule-kit/messages.ts";
import { within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import {
  isPressed,
  openApp,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { handoutMessages } from "#/messages/handout.ts";

stubBrowserBetweenTests();

afterEach(() => vi.restoreAllMocks());

const tagOf = (id: string): number => builtinRegistry.pluginById(id)!.tag!;

const openOthello = (): RenderedApp =>
  openApp((status) => ({
    ...status,
    core: { ...status.core, boardSize: 7, boardCount: 1, ruleTag: tagOf("rule-othello") },
  }));

const openShapes = (): RenderedApp =>
  openApp((status) => ({
    ...status,
    core: {
      ...status.core,
      boardSize: 6,
      boardCount: 2,
      seedScope: "per-board",
      ruleTag: tagOf("rule-shapes"),
    },
  }));

const openBingo = (): RenderedApp =>
  openApp((status) => ({
    ...status,
    core: { ...status.core, boardSize: 3, boardCount: 2, ruleTag: tagOf("rule-bingo") },
  }));

const panel = (): HTMLElement | null =>
  within(document.body).queryByRole("complementary", { name: handoutMessages.panel });

const openHandout = (): HTMLElement => {
  pressButton(handoutMessages.open);
  return panel()!;
};

const currentItems = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll("[aria-current=step]"), (item) => item.textContent ?? "");

describe("ルールの説明のパネル", () => {
  test("ルールを選ぶと帯にルールの説明のボタンが出て、押すとパネルが開き、もう一度押すと閉じる", () => {
    openOthello();
    expect(panel()).toBeNull();
    expect(isPressed(handoutMessages.open)).toBe(false);

    openHandout();
    expect(panel()).not.toBeNull();
    expect(isPressed(handoutMessages.open)).toBe(true);

    pressButton(handoutMessages.open);
    expect(panel()).toBeNull();
  });

  test("閉じるボタンでも閉じる", () => {
    openOthello();
    openHandout();
    pressButton(handoutMessages.close);
    expect(panel()).toBeNull();
  });

  test("開いたまま進められ、今の段の強調が進みに合わせて動く", () => {
    openOthello();
    const opened = openHandout();
    expect(currentItems(opened)).toEqual([ruleKitMessages.declareWinnerStep]);

    pressButton(ruleKitMessages.declareWinner(1));
    expect(panel()).not.toBeNull();
    expect(currentItems(panel()!)).toEqual([
      ruleKitMessages.placeStep([{ subject: ruleKitMessages.teamSubject(1), limit: 2 }]),
    ]);
  });

  test("盤面は覆わず、パネルは盤面とは別の領域に置かれる", () => {
    const app = openOthello();
    const opened = openHandout();
    expect(opened.contains(app.board(0))).toBe(false);
    expect(app.board(0).isConnected).toBe(true);
  });

  test("パネルの先頭の見出しは、ルールの名前", () => {
    openOthello();
    const opened = openHandout();
    const [title] = within(opened).getAllByRole("heading");
    expect(title?.textContent).toBe(othelloMessages.label);
  });

  test("印刷のボタンは、ブラウザの印刷を呼び、印刷の範囲は説明だけで、操作のボタンを含まない", () => {
    openOthello();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const opened = openHandout();
    pressButton(handoutMessages.print);
    expect(print).toHaveBeenCalledTimes(1);
    const area = opened.querySelector("[data-print-area]")!;
    expect(within(area as HTMLElement).queryAllByRole("button")).toHaveLength(0);
    expect(
      within(area as HTMLElement).getByRole("heading", { name: othelloMessages.label }),
    ).toBeTruthy();
  });

  test("帯を持たないビンゴでも、説明のボタンだけが帯に出る", () => {
    openBingo();
    expect(within(document.body).queryByRole("list", { name: ruleKitMessages.guide })).toBeNull();
    const opened = openHandout();
    expect(within(opened).getByRole("heading", { name: bingoMessages.label })).toBeTruthy();
  });

  test("ルールを選んでいないときは、説明のボタンを出さない", () => {
    openApp();
    expect(within(document.body).queryByRole("button", { name: handoutMessages.open })).toBeNull();
  });

  test("形づくりの形の図は、形の定義のマスと同じ", () => {
    openShapes();
    const opened = openHandout();
    const figures = SHAPE_IDS.map((id) => {
      const diagram = opened.querySelector(
        `[role=img][aria-label="${shapesMessages.shapeNames[id]}"]`,
      )!;
      return Array.from(diagram.children, (cell) => cell.getAttribute("data-cell"));
    });
    expect(figures).toEqual(SHAPE_IDS.map((id) => SHAPE_PATTERNS[id].variants[0]!.cells.flat()));
  });
});
