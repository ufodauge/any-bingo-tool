import { fillMessages } from "@any-bingo/plugin-fill/messages.ts";
import { ruleKitMessages } from "@any-bingo/rule-kit/messages.ts";
// @vitest-environment jsdom
import { act, fireEvent, within } from "@testing-library/react";
import { afterEach, describe, expect, test } from "vite-plus/test";

import {
  clickOn,
  isPressed,
  openApp,
  paletteIndexOf,
  pressButton,
  stubBrowserBetweenTests,
  type RenderedApp,
} from "#/app/__tests__/domSupport.tsx";
import { activeToolSelectionAtom } from "#/app/activeTool.ts";
import { builtinRegistry } from "#/app/registry.ts";
import { chooseRuleAtom } from "#/app/rule.ts";
import { startGuideHotkeys } from "#/features/guideHotkeys.ts";

stubBrowserBetweenTests();

const OTHELLO_TAG = builtinRegistry.pluginById("rule-othello")!.tag!;

let stopHotkeys: () => void = () => {};

afterEach(() => stopHotkeys());

const openOthello = (): RenderedApp => {
  const app = openApp((status) => ({
    ...status,
    core: { ...status.core, boardSize: 7, boardCount: 1, ruleTag: OTHELLO_TAG },
  }));
  stopHotkeys = startGuideHotkeys(app.store);
  return app;
};

const bandOf = (): HTMLElement => within(document.body).getByRole("list", { name: "進め方" });

const currentStepLabels = (): string[] =>
  Array.from(bandOf().querySelectorAll("[aria-current=step] [role=img]"), (mark) =>
    mark.getAttribute("aria-label")!,
  );

const placeStepOf = (team: number, limit: number): string =>
  ruleKitMessages.placeStep([{ subject: ruleKitMessages.teamSubject(team), limit }]);

const marksOf = (tile: HTMLElement): string[] => (tile.dataset.marks ?? "").split(" ");

describe("ルールの段の帯", () => {
  test("オセロ風を選ぶと、盤面の上に帯が出て、勝者を選ぶ段が今の段になる", () => {
    openOthello();
    expect(bandOf().querySelectorAll("li")).toHaveLength(6);
    expect(currentStepLabels()).toEqual([ruleKitMessages.declareWinnerStep]);
  });

  test("勝者を待っている間は、盤面のマスが idle で弱まる", () => {
    const app = openOthello();
    expect(marksOf(app.tile(0, 24))).toContain("idle");
  });

  test("勝者を選ぶと、置く段が今の段になり、置けるマスに candidate が付く", () => {
    const app = openOthello();
    pressButton(ruleKitMessages.declareWinner(1));
    expect(currentStepLabels()).toEqual([placeStepOf(1, 2)]);
    expect(marksOf(app.tile(0, 24))).toContain("candidate");
    expect(marksOf(app.tile(0, 24))).not.toContain("idle");
  });
});

describe("帯の押せるものと押せないもの", () => {
  const buttonNamed = (name: string): HTMLElement | null =>
    within(document.body).queryByRole("button", { name });

  test("段の印は押せず、押せるのは右端の操作のボタンだけ", () => {
    openOthello();
    expect(bandOf().querySelectorAll("button")).toHaveLength(0);
    expect(buttonNamed(ruleKitMessages.declareWinner(1))).not.toBeNull();
    expect(bandOf().contains(buttonNamed(ruleKitMessages.declareWinner(1)))).toBe(false);
  });

  test("勝者を選ぶ操作は 2 チームのボタンで、同じ強さで並ぶ", () => {
    openOthello();
    const strengths = [ruleKitMessages.declareWinner(1), ruleKitMessages.declareWinner(2)].map(
      (name) => buttonNamed(name)?.getAttribute("data-variant"),
    );
    expect(strengths).toEqual(["default", "default"]);
  });

  test("置く間は確定のボタンだけが残り、使い切ると確定が目立つ", () => {
    const app = openOthello();
    pressButton(ruleKitMessages.declareWinner(1));
    expect(buttonNamed(ruleKitMessages.declareWinner(1))).toBeNull();
    expect(buttonNamed(ruleKitMessages.confirmDraft)?.getAttribute("data-variant")).toBe("quiet");
    clickOn(app.tile(0, 24));
    clickOn(app.tile(0, 25));
    expect(buttonNamed(ruleKitMessages.confirmDraft)?.getAttribute("data-variant")).toBe("default");
  });

  test("下書きを消すボタン (消しゴム) は、どの段にも無い", () => {
    const app = openOthello();
    pressButton(ruleKitMessages.declareWinner(1));
    clickOn(app.tile(0, 24));
    expect(buttonNamed("下書きを消す")).toBeNull();
  });

  test("段の印には、押せるボタンのアイコン (王冠・チェック) を使わない", () => {
    openOthello();
    expect(document.querySelectorAll("svg.lucide-crown")).not.toHaveLength(0);
    expect(bandOf().querySelectorAll("svg.lucide-crown, svg.lucide-check")).toHaveLength(0);
  });
});

describe("下書きを外す", () => {
  const draftedTile = (app: RenderedApp): HTMLElement => {
    pressButton(ruleKitMessages.declareWinner(1));
    clickOn(app.tile(0, 24));
    return app.tile(0, 24);
  };

  test("下書きのマスをもう一度押すと、下書きから外れる", () => {
    const app = openOthello();
    const tile = draftedTile(app);
    clickOn(tile);
    expect(marksOf(tile)).not.toContain("draft");
  });

  test("元に戻すで、まとめて外した下書きの前の状態に戻る", () => {
    const app = openOthello();
    const tile = draftedTile(app);
    pressButton("元に戻す");
    expect(marksOf(tile)).not.toContain("draft");
  });
});

describe("置く道具の自動の切り替え", () => {
  test("道具を選ばなくても、ルールの置く道具でマスが下書きになる", () => {
    const app = openOthello();
    pressButton(ruleKitMessages.declareWinner(1));
    clickOn(app.tile(0, 24));
    expect(marksOf(app.tile(0, 24))).toContain("draft");
    expect(app.tile(0, 24).hasAttribute("data-preview")).toBe(true);
  });

  test("利用者がペイントを選ぶと、そちらが優先され、マスは下書きにならず塗られる", () => {
    const app = openOthello();
    pressButton(ruleKitMessages.declareWinner(1));
    pressButton(fillMessages.paintTool);
    pressButton("色 2");
    clickOn(app.tile(0, 24));
    expect(paletteIndexOf(app.tile(0, 24))).toBe(2);
    expect(marksOf(app.tile(0, 24))).not.toContain("draft");
  });

  test("ルールの選択が変わると、利用者の道具の選択が消える", () => {
    const app = openOthello();
    pressButton(fillMessages.paintTool);
    expect(isPressed(fillMessages.paintTool)).toBe(true);
    act(() => app.store.set(chooseRuleAtom, 0));
    expect(app.store.get(activeToolSelectionAtom)).toBeUndefined();
    expect(isPressed(fillMessages.paintTool)).toBe(false);
  });
});

describe("Enter での確定", () => {
  const draftOneTile = (app: RenderedApp): void => {
    pressButton(ruleKitMessages.declareWinner(1));
    clickOn(app.tile(0, 24));
  };

  test("Enter を押すと、帯の確定ボタンと同じく下書きが確定して塗られる", () => {
    const app = openOthello();
    draftOneTile(app);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(marksOf(app.tile(0, 24))).not.toContain("draft");
    expect(currentStepLabels()).toEqual([placeStepOf(2, 1)]);
  });

  test("ボタンにフォーカスがあるときの Enter は、帯のキーとしては扱わない", () => {
    const app = openOthello();
    draftOneTile(app);
    fireEvent.keyDown(
      within(document.body).getByRole("button", { name: ruleKitMessages.confirmDraft }),
      {
        key: "Enter",
      },
    );
    expect(marksOf(app.tile(0, 24))).toContain("draft");
  });
});
