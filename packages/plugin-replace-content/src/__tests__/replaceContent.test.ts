import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { nodeOfKind } from "@any-bingo/engine/testing/viewNodes.ts";
import { describe, expect, test } from "vite-plus/test";

import { candidatesOf, pickRandomReplacement } from "#/candidates.ts";
import { iconPrefsLocal, type IconPrefs } from "#/iconPrefs.ts";
import { replaceContentMessages } from "#/messages.ts";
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
const prefs = (patch: Partial<IconPrefs> = {}): IconPrefs => ({
  ...iconPrefsLocal.empty(),
  ...patch,
});
const replaceContext = (rows: number[][], labels = ICON_LABELS, patch: Partial<IconPrefs> = {}) =>
  createHarness({
    plugins: [erasePlugin(replaceContentPlugin)],
    boards: gridBoards({ size: 3, count: 1 }),
    icons: iconsNamed(labels),
    sections: { [REPLACE_CONTENT_TAG]: rows },
    locals: { "replace-content": prefs(patch) },
  }).contextFor(replaceContentPlugin);

const emptyRow = () => Array.from({ length: 9 }, () => 0);
const rowWith = (values: Record<number, number>) =>
  emptyRow().map((value, key) => values[key] ?? value);
const setState = (row: number[]) => ({ kind: "set-state", value: [row] });
const at = (key: number) => ({ boardIndex: 0, tile: unitTile(key), tileIndex: key });

describe("中身の差し替えの見た目", () => {
  const ctx = replaceContext([[0, 2, 1, 9]]);

  test("値 n はアイコン資源の n 番目 (0 始まりで n - 1) を中身にし、中身の層に置く", () => {
    expect(replaceContentPlugin.decorateTile?.(ctx, at(1))?.content).toEqual({
      kind: "resource",
      index: 1,
    });
    expect(replaceContentPlugin.decorateTile?.(ctx, at(2))?.content).toEqual({
      kind: "resource",
      index: 0,
    });
    expect(replaceContentPlugin.layer).toBe("content");
  });

  test("差し替えたマスには、差し替えたことを示す印を付ける", () => {
    expect(replaceContentPlugin.decorateTile?.(ctx, at(1))?.marks).toEqual(["replaced"]);
  });

  test("差し替えなし・行やキーが無い・アイコンの範囲外は何もしない", () => {
    expect(replaceContentPlugin.decorateTile?.(ctx, at(0))).toBeUndefined();
    expect(replaceContentPlugin.decorateTile?.(ctx, at(8))).toBeUndefined();
    expect(replaceContentPlugin.decorateTile?.(ctx, at(3))).toBeUndefined();
    expect(replaceContentPlugin.decorateTile?.(ctx, { ...at(0), boardIndex: 5 })).toBeUndefined();
  });
});

describe("中身の差し替えのメニュー", () => {
  const menuOf = (rows: number[][], labels = ICON_LABELS, patch: Partial<IconPrefs> = {}) =>
    replaceContentPlugin.views?.cellMenu?.(replaceContext(rows, labels, patch), at(1))?.children;
  const buttonWithIcon = (menu: ReturnType<typeof menuOf>, icon: string) =>
    nodeOfKind(menu, "group")?.children.find(
      (node) => node.kind === "button" && node.icon === icon,
    );
  const runButton = (menu: ReturnType<typeof menuOf>) =>
    (menu ?? []).find((node) => node.kind === "button" && node.prominence === "primary");

  test("今の差し替えを見せ、全てのアイコンを候補に出し、選んだ候補は設定から選ぶ", () => {
    const menu = menuOf([[0, 2]], ICON_LABELS, { chosen: 3 });
    expect(nodeOfKind(nodeOfKind(menu, "group")?.children, "resource-image")).toMatchObject({
      resource: 1,
    });
    expect(nodeOfKind(menu, "resource-choices")).toMatchObject({
      items: ICON_LABELS.map((_, index) => index),
      selected: 2,
    });
  });

  test("候補を選んでいなければ、何も選ばれていない", () => {
    expect(nodeOfKind(menuOf([[0, 2]]), "resource-choices")?.selected).toBeUndefined();
  });

  test("アイコンが無ければランダムは押せない", () => {
    expect(buttonWithIcon(menuOf([[]]), "dice-5")).toMatchObject({ disabled: false });
    expect(buttonWithIcon(menuOf([[]], []), "dice-5")).toMatchObject({ disabled: true });
  });

  test("差し替えが無ければ、元に戻す操作を出さない", () => {
    expect(buttonWithIcon(menuOf([[0, 2]]), "undo-2")).toBeDefined();
    expect(buttonWithIcon(menuOf([[]]), "undo-2")).toBeUndefined();
  });

  test("対象の選択肢は 3 つで、選んでいる対象を示す", () => {
    expect(
      nodeOfKind(menuOf([[]], ICON_LABELS, { target: "neighbors" }), "segmented"),
    ).toMatchObject({
      label: replaceContentMessages.targetsLabel,
      options: [{ icon: "square" }, { icon: "move" }, { icon: "shuffle" }],
      selected: 1,
    });
  });

  test("ランダムのときだけ、マスの数の入力を出し、上限は候補の数にする", () => {
    const countOf = (patch: Partial<IconPrefs>) =>
      nodeOfKind(
        menuOf([[]], ICON_LABELS, patch)?.flatMap((node) =>
          node.kind === "group" ? node.children : [],
        ),
        "number",
      );
    expect(countOf({ target: "self" })).toBeUndefined();
    expect(countOf({ target: "random", count: 20, chosen: 1 })).toMatchObject({
      value: 9,
      min: 1,
      max: 9,
    });
  });

  test("主の操作は常に出し、候補を選んでいて、差し替えるマスがあるときだけ押せる", () => {
    expect(runButton(menuOf([[]]))).toMatchObject({ disabled: true });
    expect(runButton(menuOf([[]], ICON_LABELS, { chosen: 1 }))).toMatchObject({
      label: replaceContentMessages.run,
      closesMenu: true,
      disabled: false,
    });
    expect(runButton(menuOf([[0, 2]], ICON_LABELS, { chosen: 1 }))).toMatchObject({
      disabled: true,
    });
    expect(runButton(menuOf([[0, 2]], ICON_LABELS, { chosen: 1, overwrite: true }))).toMatchObject({
      disabled: false,
    });
  });

  test("アイコンの数を超えた選択は、選んでいないものとして扱う", () => {
    expect(runButton(menuOf([[]], ICON_LABELS, { chosen: 9 }))).toMatchObject({ disabled: true });
  });
});

describe("中身の差し替えの操作", () => {
  const handle = (
    rows: number[][],
    intent: Parameters<NonNullable<typeof replaceContentPlugin.handleIntent>>[1],
    input = NO_INPUT,
    labels = ICON_LABELS,
    patch: Partial<IconPrefs> = {},
  ) => replaceContentPlugin.handleIntent?.(replaceContext(rows, labels, patch), intent, input);
  const address = { boardIndex: 0, key: 4 };
  const local = (patch: Partial<IconPrefs>) => [{ kind: "set-local", value: prefs(patch) }];
  const run = (rows: number[][], patch: Partial<IconPrefs>) =>
    handle(rows, { kind: "run", ...address }, NO_INPUT, ICON_LABELS, patch);

  test("候補を選ぶと、資源の番号 + 1 を選択に書くだけで、盤面は変えない。範囲外は無視する", () => {
    expect(handle([[]], { kind: "choose" }, { kind: "number", value: 2 })).toEqual(
      local({ chosen: 3 }),
    );
    expect(handle([[]], { kind: "choose" }, { kind: "number", value: 3 })).toEqual([]);
    expect(handle([[]], { kind: "choose" }, NO_INPUT)).toEqual([]);
  });

  test("外すと、そのマスだけ 0 に戻す", () => {
    expect(handle([rowWith({ 4: 2, 5: 1 })], { kind: "clear", ...address })).toEqual([
      setState(rowWith({ 5: 1 })),
    ]);
  });

  test("ランダムは、今の選択以外を、状態から決まる乱数で選択に書く", () => {
    const pick = () =>
      handle([[]], { kind: "pick-random", ...address }, NO_INPUT, ICON_LABELS, { chosen: 1 });
    const [op] = pick() ?? [];
    expect(op).toMatchObject({ kind: "set-local" });
    expect((op as { value: IconPrefs }).value.chosen).not.toBe(1);
    expect(pick()).toEqual([op]);
  });

  test("ランダムを続けて押すと、2 つの間を往復せず、全ての候補に行き渡る", () => {
    const labels = Array.from({ length: 8 }, (_, i) => `Icon${i}`);
    const pressRandom = (current: IconPrefs): IconPrefs => {
      const [op] =
        handle([[]], { kind: "pick-random", ...address }, NO_INPUT, labels, current) ?? [];
      return (op as { value: IconPrefs }).value;
    };
    const visited = new Set<number>();
    let current = prefs();
    for (let i = 0; i < 64; i++) {
      current = pressRandom(current);
      visited.add(current.chosen);
    }
    expect(visited.size).toBe(labels.length);
  });

  test("アイコンが無ければランダムは何もしない", () => {
    expect(handle([[]], { kind: "pick-random", ...address }, NO_INPUT, [])).toEqual([]);
  });

  test("対象・上書き・個数を、メモリだけの設定に書く", () => {
    expect(handle([[]], { kind: "choose-target" }, { kind: "number", value: 2 })).toEqual(
      local({ target: "random" }),
    );
    expect(handle([[]], { kind: "choose-target" }, { kind: "number", value: 7 })).toEqual([]);
    expect(handle([[]], { kind: "toggle-overwrite" }, { kind: "boolean", value: true })).toEqual(
      local({ overwrite: true }),
    );
    expect(handle([[]], { kind: "choose-count" }, { kind: "number", value: 4.7 })).toEqual(
      local({ count: 4 }),
    );
    expect(iconPrefsLocal.persistence).toBe("session");
    expect(iconPrefsLocal.accept(prefs({ chosen: 2 }))).toEqual(prefs({ chosen: 2 }));
    expect(iconPrefsLocal.accept({ ...prefs(), chosen: -1 })).toBeUndefined();
    expect(iconPrefsLocal.accept({ ...prefs(), draws: -1 })).toBeUndefined();
  });

  test("ランダムの回数を持たない古い設定も、回数 0 として読む", () => {
    const { draws: _draws, ...withoutDraws } = prefs({ chosen: 2 });
    expect(iconPrefsLocal.accept(withoutDraws)).toEqual(prefs({ chosen: 2 }));
  });

  test("差し替え: このマスのみ。差し替え済みは、上書きしないと変えない", () => {
    expect(run([[]], { chosen: 2 })).toEqual([setState(rowWith({ 4: 2 }))]);
    expect(run([rowWith({ 4: 3 })], { chosen: 2 })).toEqual([]);
    expect(run([rowWith({ 4: 3 })], { chosen: 2, overwrite: true })).toEqual([
      setState(rowWith({ 4: 2 })),
    ]);
  });

  test("差し替え: 上下左右のうち、差し替え済みでない隣だけ書く", () => {
    expect(run([rowWith({ 1: 3 })], { chosen: 2, target: "neighbors" })).toEqual([
      setState(rowWith({ 1: 3, 3: 2, 5: 2, 7: 2 })),
    ]);
    expect(run([rowWith({ 1: 3 })], { chosen: 2, target: "neighbors", overwrite: true })).toEqual([
      setState(rowWith({ 1: 2, 3: 2, 5: 2, 7: 2 })),
    ]);
  });

  test("差し替え: ランダムは数だけ、差し替え済みでないマスから選び、同じ状態なら同じ結果になる", () => {
    const patch = { chosen: 1, target: "random", count: 3 } as const;
    const rows = [rowWith({ 0: 2, 1: 2 })];
    const first = run(rows, patch);
    const row = ((first ?? [])[0] as { value: number[][] }).value[0]!;
    const written = row.flatMap((value, key) => (value === 1 ? [key] : []));
    expect(written).toHaveLength(3);
    expect(written.every((key) => key >= 2)).toBe(true);
    expect(run(rows, patch)).toEqual(first);
  });

  test("差し替え: ランダムの数が候補より多ければ、候補をすべて書く", () => {
    const rows = [rowWith({ 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 })];
    expect(run(rows, { chosen: 1, target: "random", count: 9 })).toEqual([
      setState(rowWith({ 0: 2, 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 7: 1, 8: 1 })),
    ]);
  });

  test("差し替え: 上書きのランダムは、選んだ候補と違うマスだけを対象にする", () => {
    const rows = [rowWith({ 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1 })];
    expect(run(rows, { chosen: 1, target: "random", count: 9, overwrite: true })).toEqual([
      setState(rowWith({ 0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 })),
    ]);
  });

  test("候補を選んでいなければ、差し替えない", () => {
    expect(run([[]], {})).toEqual([]);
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
