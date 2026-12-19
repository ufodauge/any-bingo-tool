import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { nodeOfKind } from "@any-bingo/engine/testing/viewNodes.ts";
import { describe, expect, test } from "vite-plus/test";

import { candidatesOf, pickRandomReplacement } from "#/candidates.ts";
import { REPLACE_CONTENT_VALUE_MAX, replaceContentPlugin, replaceContentState } from "#/plugin.ts";

const REPLACE_CONTENT_TAG = 23;
const ICON_LABELS = ["Cat", "Dog", "Cattle"];
const unitTile = (key: number): Tile => ({
  key,
  x: key % 3,
  y: Math.floor(key / 3),
  width: 1,
  height: 1,
});
const replaceContext = (rows: number[][], labels = ICON_LABELS) =>
  createHarness({
    plugins: [erasePlugin(replaceContentPlugin)],
    boards: gridBoards({ size: 3, count: 1 }),
    icons: iconsNamed(labels),
    sections: { [REPLACE_CONTENT_TAG]: rows },
  }).contextFor(replaceContentPlugin);

const emptyRow = () => Array.from({ length: 9 }, () => 0);
const rowWith = (values: Record<number, number>) =>
  emptyRow().map((value, key) => values[key] ?? value);
const setState = (row: number[]) => ({ kind: "set-state", value: [row] });
const at = (key: number) => ({ boardIndex: 0, tile: unitTile(key), tileIndex: key });

describe("中身の差し替えの見た目", () => {
  const ctx = replaceContext([[0, 2, 1, 9]]);

  test("値 n はアイコン資源の n 番目 (0 始まりで n - 1) を中身にし、中身の層に置く", () => {
    expect(replaceContentPlugin.decorateTile?.(ctx, at(1))).toEqual({
      content: { kind: "resource", index: 1 },
    });
    expect(replaceContentPlugin.decorateTile?.(ctx, at(2))).toEqual({
      content: { kind: "resource", index: 0 },
    });
    expect(replaceContentPlugin.layer).toBe("content");
  });

  test("差し替えなし・行やキーが無い・アイコンの範囲外は何もしない", () => {
    expect(replaceContentPlugin.decorateTile?.(ctx, at(0))).toBeUndefined();
    expect(replaceContentPlugin.decorateTile?.(ctx, at(8))).toBeUndefined();
    expect(replaceContentPlugin.decorateTile?.(ctx, at(3))).toBeUndefined();
    expect(replaceContentPlugin.decorateTile?.(ctx, { ...at(0), boardIndex: 5 })).toBeUndefined();
  });
});

describe("中身の差し替えのメニュー", () => {
  const menuOf = (rows: number[][], labels = ICON_LABELS) =>
    replaceContentPlugin.views?.cellMenu?.(replaceContext(rows, labels), at(1))?.children;
  const buttonWithIcon = (rows: number[][], icon: string, labels = ICON_LABELS) =>
    nodeOfKind(menuOf(rows, labels), "group")?.children.find(
      (node) => node.kind === "button" && node.icon === icon,
    );

  test("今の差し替えを見せ、全てのアイコンを候補に出す", () => {
    const menu = menuOf([[0, 2]]);
    expect(nodeOfKind(nodeOfKind(menu, "group")?.children, "resource-image")).toMatchObject({
      resource: 1,
    });
    expect(nodeOfKind(menu, "resource-choices")).toMatchObject({
      items: ICON_LABELS.map((_, index) => index),
      selected: 1,
    });
  });

  test("アイコンが無ければランダムは押せない", () => {
    expect(buttonWithIcon([[]], "dice-5")).toMatchObject({ disabled: false });
    expect(buttonWithIcon([[]], "dice-5", [])).toMatchObject({ disabled: true });
  });

  test("差し替えが無ければ、元に戻す操作を出さない", () => {
    expect(buttonWithIcon([[0, 2]], "undo-2")).toBeDefined();
    expect(buttonWithIcon([[]], "undo-2")).toBeUndefined();
  });
});

describe("中身の差し替えの操作", () => {
  const handle = (
    rows: number[][],
    intent: Parameters<NonNullable<typeof replaceContentPlugin.handleIntent>>[1],
    input = NO_INPUT,
    labels = ICON_LABELS,
  ) => replaceContentPlugin.handleIntent?.(replaceContext(rows, labels), intent, input);
  const address = { boardIndex: 0, key: 4 };

  test("候補を選ぶと、そのマスに資源の番号 + 1 を書く。範囲外は無視する", () => {
    expect(handle([[]], { kind: "choose", ...address }, { kind: "number", value: 2 })).toEqual([
      setState(rowWith({ 4: 3 })),
    ]);
    expect(handle([[]], { kind: "choose", ...address }, { kind: "number", value: 3 })).toEqual([]);
    expect(handle([[]], { kind: "choose", ...address }, NO_INPUT)).toEqual([]);
  });

  test("外すと 0 に戻す", () => {
    expect(handle([rowWith({ 4: 2 })], { kind: "clear", ...address })).toEqual([
      setState(emptyRow()),
    ]);
  });

  test("ランダムは、今の差し替え以外を、状態から決まる乱数で選ぶ", () => {
    const pick = () => handle([rowWith({ 4: 1 })], { kind: "pick-random", ...address });
    const [op] = pick() ?? [];
    expect(op).not.toEqual(setState(rowWith({ 4: 1 })));
    expect(pick()).toEqual([op]);
  });

  test("アイコンが無ければランダムは何もしない", () => {
    expect(handle([[]], { kind: "pick-random", ...address }, NO_INPUT, [])).toEqual([]);
  });
});

describe("中身の差し替えの状態", () => {
  test("空のときは書かない形で、値の上限はアイコン資源の数の上限 + 1", () => {
    expect(replaceContentState.empty()).toEqual([]);
    expect(REPLACE_CONTENT_VALUE_MAX).toBe(16384);
  });

  test("リセットで全ボードが消える", () => {
    expect(replaceContentState.reset?.([[1, 2]], { kind: "all" })).toEqual([]);
  });
});

describe("candidatesOf", () => {
  test("全てのアイコンを、資源の番号つきで候補にする", () => {
    expect(candidatesOf([{ label: "Cat" }, { label: "dog" }])).toEqual([
      { index: 0 },
      { index: 1 },
    ]);
  });
});

describe("pickRandomReplacement", () => {
  const matches = [{ index: 0 }, { index: 1 }, { index: 2 }];

  test("現在の差し替え以外に候補があるときは、現在のものを選ばない", () => {
    expect(pickRandomReplacement(matches, 2, () => 0)).toBe(1);
    expect(pickRandomReplacement(matches, 2, () => 0.5)).toBe(3);
    expect(pickRandomReplacement(matches, 2, () => 0.99)).toBe(3);
  });

  test("候補が現在のものだけなら、その値を返す", () => {
    expect(pickRandomReplacement([{ index: 1 }], 2, () => 0)).toBe(2);
  });

  test("候補が無ければ undefined を返す", () => {
    expect(pickRandomReplacement([], 0, () => 0)).toBeUndefined();
  });

  test("未設定のときは、候補全てから選ぶ", () => {
    expect(pickRandomReplacement(matches, 0, () => 0)).toBe(1);
    expect(pickRandomReplacement(matches, 0, () => 0.99)).toBe(3);
  });

  test("乱数がちょうど 1 を返しても、最後の候補を選ぶ", () => {
    expect(pickRandomReplacement(matches, 0, () => 1)).toBe(3);
  });

  test("選ぶ値は候補の番号に 1 を足したものになる", () => {
    expect(pickRandomReplacement([{ index: 4 }, { index: 7 }], 0, () => 0.6)).toBe(8);
  });
});
