// @vitest-environment jsdom
import { shapesMessages } from "@any-bingo/plugin-rule-shapes/messages.ts";
import { SHAPE_IDS, SHAPE_PATTERNS } from "@any-bingo/plugin-rule-shapes/shapes.ts";
import { fireEvent, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";

import {
  isPressed,
  openApp,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { builtinRegistry } from "#/app/registry.ts";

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
  within(document.body).queryByRole("complementary", { name: "ルールの説明" });

const openHandout = (): HTMLElement => {
  pressButton("ルールの説明");
  return panel()!;
};

const currentItems = (root: HTMLElement): string[] =>
  Array.from(root.querySelectorAll("[aria-current=step]"), (item) => item.textContent ?? "");

describe("ルールの説明のパネル", () => {
  test("ルールを選ぶと帯にルールの説明のボタンが出て、押すとパネルが開き、もう一度押すと閉じる", () => {
    openOthello();
    expect(panel()).toBeNull();
    expect(isPressed("ルールの説明")).toBe(false);

    openHandout();
    expect(panel()).not.toBeNull();
    expect(isPressed("ルールの説明")).toBe(true);

    pressButton("ルールの説明");
    expect(panel()).toBeNull();
  });

  test("閉じるボタンでも閉じる", () => {
    openOthello();
    openHandout();
    pressButton("閉じる");
    expect(panel()).toBeNull();
  });

  test("開いたまま進められ、今の段の強調が進みに合わせて動く", () => {
    openOthello();
    const opened = openHandout();
    expect(currentItems(opened)).toEqual(["勝った方のチームを選ぶ"]);

    pressButton("チーム 1 の勝ち");
    expect(panel()).not.toBeNull();
    expect(currentItems(panel()!)).toEqual(["チーム 1 が 2 マス置く"]);
  });

  test("盤面は覆わず、パネルは盤面とは別の領域に置かれる", () => {
    const app = openOthello();
    const opened = openHandout();
    expect(opened.contains(app.board(0))).toBe(false);
    expect(app.board(0).isConnected).toBe(true);
  });

  test("パネルには、ルールの名前と共通の見出しが並ぶ", () => {
    openOthello();
    const opened = openHandout();
    const headings = within(opened)
      .getAllByRole("heading")
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      "オセロ風",
      "目的",
      "準備",
      "1 ラウンドの流れ",
      "置ける場所",
      "得点と効果",
      "終わり方",
      "GM がすること",
    ]);
  });

  test("印刷のボタンは、ブラウザの印刷を呼び、印刷の範囲は説明だけで、操作のボタンを含まない", () => {
    openOthello();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    const opened = openHandout();
    pressButton("印刷");
    expect(print).toHaveBeenCalledTimes(1);
    const area = opened.querySelector("[data-print-area]")!;
    expect(within(area as HTMLElement).queryAllByRole("button")).toHaveLength(0);
    expect(within(area as HTMLElement).getByRole("heading", { name: "オセロ風" })).toBeTruthy();
  });

  test("帯を持たないビンゴでも、説明のボタンだけが帯に出る", () => {
    openBingo();
    expect(within(document.body).queryByRole("list", { name: "進め方" })).toBeNull();
    const opened = openHandout();
    expect(within(opened).getByRole("heading", { name: "ビンゴ" })).toBeTruthy();
  });

  test("ルールを選んでいないときは、説明のボタンを出さない", () => {
    openApp();
    expect(within(document.body).queryByRole("button", { name: "ルールの説明" })).toBeNull();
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

  test("設定を変えると、説明の文も変わる", () => {
    openOthello();
    pressButton("設定");
    fireEvent.click(within(document.body).getByRole("radio", { name: "拒む" }));
    document.querySelectorAll("dialog").forEach((dialog) => dialog.close());
    const opened = openHandout();
    expect(opened.textContent).toContain("押しても置けない");
  });
});
