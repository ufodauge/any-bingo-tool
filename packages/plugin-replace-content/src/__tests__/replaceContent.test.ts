import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { nodeOfKind } from "@any-bingo/engine/__tests__/viewNodes.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { matchingIcons, pickRandomReplacement } from "#/filter.ts";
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
const replaceContext = (rows: number[][], filter = "", labels = ICON_LABELS) =>
  createHarness({
    plugins: [erasePlugin(replaceContentPlugin)],
    boards: gridBoards({ size: 3, count: 1 }),
    icons: iconsNamed(labels),
    sections: { [REPLACE_CONTENT_TAG]: rows },
    locals: { "replace-content": { filter } },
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
  const section = (rows: number[][], filter = "") =>
    replaceContentPlugin.views?.cellMenu?.(replaceContext(rows, filter), at(1));

  test("今の差し替えを見せ、絞り込みの文字と、絞った候補を出す", () => {
    const menu = section([[0, 2]], "cat");
    expect(menu?.children).toMatchObject([
      {
        kind: "group",
        children: [
          { kind: "resource-image", resource: 1 },
          { kind: "search", value: "cat" },
          { kind: "button", icon: "dice-5", disabled: false },
          { kind: "button", icon: "undo-2" },
        ],
      },
      { kind: "resource-choices", items: [0, 2], selected: 1, presentation: "inline" },
    ]);
  });

  test("候補が無ければランダムは押せず、差し替えが無ければ外す操作を出さない", () => {
    const menu = section([[]], "zzz");
    expect(nodeOfKind(menu?.children, "group")).toMatchObject({
      children: [
        { kind: "resource-image", resource: undefined },
        { kind: "search" },
        { icon: "dice-5", disabled: true },
      ],
    });
  });
});

describe("中身の差し替えの操作", () => {
  const handle = (
    rows: number[][],
    intent: Parameters<NonNullable<typeof replaceContentPlugin.handleIntent>>[1],
    input = NO_INPUT,
    filter = "",
  ) => replaceContentPlugin.handleIntent?.(replaceContext(rows, filter), intent, input);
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

  test("絞り込みの文字は端末の状態ではなく、そのセッションの状態に書く", () => {
    expect(handle([], { kind: "filter" }, { kind: "text", value: "ca" })).toEqual([
      { kind: "set-local", value: { filter: "ca" } },
    ]);
    expect(handle([], { kind: "filter" }, NO_INPUT)).toEqual([]);
  });

  test("ランダムは絞り込んだ候補から、今の差し替え以外を、状態から決まる乱数で選ぶ", () => {
    const pick = () =>
      handle([rowWith({ 4: 1 })], { kind: "pick-random", ...address }, NO_INPUT, "cat");
    const [op] = pick() ?? [];
    expect(op).toEqual(setState(rowWith({ 4: 3 })));
    expect(pick()).toEqual([op]);
  });

  test("候補が無ければランダムは何もしない", () => {
    expect(handle([[]], { kind: "pick-random", ...address }, NO_INPUT, "zzz")).toEqual([]);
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

describe("matchingIcons", () => {
  const items = [{ label: "Cat" }, { label: "dog" }, { label: "Cattle" }];

  test("ラベルに含むものを、資源の番号つきで残す", () => {
    expect(matchingIcons(items, "cat").map(({ index }) => index)).toEqual([0, 2]);
    expect(matchingIcons(items, "DO").map(({ index }) => index)).toEqual([1]);
  });

  test("空の入力は全て残す。前後の空白は無視する", () => {
    expect(matchingIcons(items, "")).toHaveLength(3);
    expect(matchingIcons(items, "  cattle ").map(({ index }) => index)).toEqual([2]);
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

  test("未設定のときは、絞り込まれた候補全てから選ぶ", () => {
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
