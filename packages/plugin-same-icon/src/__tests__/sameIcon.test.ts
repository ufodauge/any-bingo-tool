import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { MARK_CELLS_MAX } from "@any-bingo/contract/limits.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { gridBoards } from "@any-bingo/engine/testing/boards.ts";
import { createHarness, iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { sameIconMessages } from "#/messages.ts";
import { sameIconPlugin } from "#/plugin.ts";
import {
  emptySameIconState,
  sameIconStateCodec,
  withBoardSame,
  type SameIconState,
} from "#/sameIconState.ts";

const SAME_ICON_TAG = 27;
const SIDE = 3;
const CELLS = SIDE * SIDE;
const ICON_LABELS = ["a", "b", "c", "d"];
const ALL_KEYS = Array.from({ length: CELLS }, (_, key) => key);

const unitTile = (key: number): Tile => ({
  key,
  x: key % SIDE,
  y: Math.floor(key / SIDE),
  width: 1,
  height: 1,
});

const sameIconContext = (state: SameIconState = emptySameIconState(), labels = ICON_LABELS) =>
  createHarness({
    plugins: [erasePlugin(sameIconPlugin)],
    boards: gridBoards({ size: SIDE, count: 2 }),
    icons: iconsNamed(labels),
    sections: { [SAME_ICON_TAG]: state },
  }).contextFor(sameIconPlugin);

const stateOf = (ops: readonly { readonly kind: string; readonly value?: unknown }[]) => {
  const op = ops.find((candidate) => candidate.kind === "set-state");
  if (op === undefined) throw new Error("state was not written");
  return op.value as SameIconState;
};

const toggle = (state: SameIconState, boardIndex: number, value: boolean) =>
  sameIconPlugin.handleIntent!(
    sameIconContext(state),
    { kind: "toggle-board", boardIndex },
    { kind: "boolean", value },
  );

const setCells = (state: SameIconState, value: number) =>
  sameIconPlugin.handleIntent!(
    sameIconContext(state),
    { kind: "set-cells" },
    { kind: "number", value },
  );

const settingsOf = (state: SameIconState) =>
  sameIconPlugin.views?.settings?.(sameIconContext(state)) ?? [];

const numberNode = (state: SameIconState) => {
  const node = settingsOf(state).find((candidate) => candidate.kind === "number");
  if (node?.kind !== "number") throw new Error("cells input is missing");
  return node;
};

const toggleNodes = (state: SameIconState) => {
  const group = settingsOf(state).find((candidate) => candidate.kind === "group");
  if (group?.kind !== "group") throw new Error("boards group is missing");
  return group.children.filter((child) => child.kind === "toggle");
};

const contentAt = (state: SameIconState, boardIndex: number, key: number) =>
  sameIconPlugin.decorateTile?.(sameIconContext(state), {
    boardIndex,
    tile: unitTile(key),
    tileIndex: key,
  })?.content;

describe("盤面ごとのオンとオフ", () => {
  test("オンにすると、アイコン 1 つとマスを選んで、その盤面だけが状態に入る", () => {
    const state = stateOf(toggle(emptySameIconState(), 1, true));
    expect(state.boards).toHaveLength(1);
    expect(state.boards[0]).toMatchObject({ boardIndex: 1 });
    expect(state.boards[0]?.icon).toBeLessThan(ICON_LABELS.length);
    expect(state.boards[0]?.keys).toEqual(ALL_KEYS);
  });

  test("オフにすると、その盤面だけが消える", () => {
    const both = withBoardSame(withBoardSame(emptySameIconState(), 0, { icon: 1, keys: [0] }), 1, {
      icon: 2,
      keys: [1],
    });
    expect(stateOf(toggle(both, 0, false)).boards).toMatchObject([{ boardIndex: 1 }]);
  });

  test("アイコンが無いときは、オンにしても何も起きない", () => {
    const ops = sameIconPlugin.handleIntent!(
      sameIconContext(emptySameIconState(), []),
      { kind: "toggle-board", boardIndex: 0 },
      { kind: "boolean", value: true },
    );
    expect(ops).toEqual([]);
  });

  test("盤面が無い番号は、オンにしても何も起きない", () => {
    expect(toggle(emptySameIconState(), 5, true)).toEqual([]);
  });

  test("オン・オフの切り替えは、押した状態を反映する", () => {
    const on = withBoardSame(emptySameIconState(), 1, { icon: 0, keys: [0] });
    expect(toggleNodes(on).map((node) => node.kind === "toggle" && node.pressed)).toEqual([
      false,
      true,
    ]);
  });
});

describe("そろえるマス数", () => {
  test("n マスだけを選び、全部盤面のマスで重ならない", () => {
    const keys =
      stateOf(toggle({ ...emptySameIconState(), cells: 4 }, 0, true)).boards[0]?.keys ?? [];
    expect(keys).toHaveLength(4);
    expect(new Set(keys).size).toBe(4);
    expect(keys.every((key) => ALL_KEYS.includes(key))).toBe(true);
  });

  test("マス数以上を確定すると上限で保存し、表示はマス数に収まる", () => {
    expect(stateOf(setCells(emptySameIconState(), CELLS)).cells).toBe(MARK_CELLS_MAX);
    expect(stateOf(setCells(emptySameIconState(), CELLS + 5)).cells).toBe(MARK_CELLS_MAX);
    expect(stateOf(setCells(emptySameIconState(), 3)).cells).toBe(3);
    expect(numberNode(emptySameIconState())).toMatchObject({ value: CELLS, min: 1, max: CELLS });
    expect(numberNode({ ...emptySameIconState(), cells: 3 })).toMatchObject({ value: 3 });
  });

  test("マス数を変えると、オンの盤面は新しい数で引き直し、オフの盤面は増えない", () => {
    const on = withBoardSame(emptySameIconState(), 0, { icon: 0, keys: ALL_KEYS });
    const next = stateOf(setCells(on, 2));
    expect(next.boards).toHaveLength(1);
    expect(next.boards[0]).toMatchObject({ boardIndex: 0 });
    expect(next.boards[0]?.keys).toHaveLength(2);
  });

  test("オンの盤面が無いときにマス数を変えても、盤面は増えない", () => {
    expect(stateOf(setCells(emptySameIconState(), 2)).boards).toEqual([]);
  });
});

describe("引き直しと決定性", () => {
  const partial = { ...emptySameIconState(), cells: 3 };

  test("同じ状態からは同じ結果になる", () => {
    expect(stateOf(toggle(partial, 0, true))).toEqual(stateOf(toggle(partial, 0, true)));
  });

  test("オフにしてオンにし直すと、引いた回数が進み、選びが変わりうる", () => {
    const drawn = (state: SameIconState) => JSON.stringify(state.boards);
    const seen = new Set<string>();
    let state = partial;
    for (let i = 0; i < 12; i++) {
      state = stateOf(toggle(state, 0, true));
      seen.add(drawn(state));
      state = stateOf(toggle(state, 0, false));
    }
    expect(seen.size).toBeGreaterThan(1);
    expect(state.draws).toBeGreaterThan(partial.draws);
  });
});

describe("見た目", () => {
  const state = withBoardSame(emptySameIconState(), 1, { icon: 2, keys: [3, 7] });

  test("選んだマスだけがそのアイコンの中身になり、中身の層に置く", () => {
    expect(contentAt(state, 1, 3)).toEqual({ kind: "resource", index: 2 });
    expect(contentAt(state, 1, 7)).toEqual({ kind: "resource", index: 2 });
    expect(ALL_KEYS.filter((key) => contentAt(state, 1, key) !== undefined)).toEqual([3, 7]);
    expect(sameIconPlugin.layer).toBe("content");
  });

  test("もう一方の盤面と、アイコンが範囲外のときは何もしない", () => {
    expect(contentAt(state, 0, 3)).toBeUndefined();
    const gone = withBoardSame(emptySameIconState(), 1, { icon: ICON_LABELS.length, keys: [3] });
    expect(contentAt(gone, 1, 3)).toBeUndefined();
  });
});

describe("設定", () => {
  test("盤面ごとに別のアイコンの切り替えを 2 つ出し、名前は左右で違う", () => {
    const toggles = toggleNodes(emptySameIconState());
    expect(toggles).toHaveLength(2);
    expect(toggles.map((node) => node.kind === "toggle" && node.label)).toEqual([
      sameIconMessages.enableLeft,
      sameIconMessages.enableRight,
    ]);
    const icons = toggles.map((node) => node.kind === "toggle" && node.icon);
    expect(new Set(icons).size).toBe(2);
  });
});

describe("状態の形式", () => {
  test("バイト列に書いて読むと同じになる", () => {
    const state = withBoardSame({ ...emptySameIconState(), cells: 5 }, 1, {
      icon: 9,
      keys: [0, 4, 8],
    });
    const bytes = Uint8Array.from(encodeToBytes(sameIconStateCodec, state));
    expect(decodeFromBytes(sameIconStateCodec, bytes)).toEqual(state);
  });

  test("盤面を引き直す・盤面を替えると、盤面の状態だけを消し、設定は残す", () => {
    const state = withBoardSame({ ...emptySameIconState(), cells: 5 }, 1, { icon: 1, keys: [0] });
    const decl = sameIconPlugin.state;
    expect(decl?.reset?.(state, { kind: "all" })).toMatchObject({ cells: 5, boards: [] });
    expect(decl?.reset?.(state, { kind: "board", index: 0 })).toEqual(state);
    expect(decl?.reset?.(state, { kind: "board", index: 1 })?.boards).toEqual([]);
  });
});
