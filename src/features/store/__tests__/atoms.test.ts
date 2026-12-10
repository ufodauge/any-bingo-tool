import { createStore } from "jotai";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import { customPointsPlugin, fillPlugin, scorePlugin } from "../../../app/registry";
import { encodeToBase64Url } from "../../../core/state/legacy/gameStatusCodec";
import type { LegacyGameStatus } from "../../../core/state/legacy/schema";
import { boardSizeAtom } from "../../../core/state/coreAtoms";
import { paintTiles } from "../../../plugins/fill";
import { cellSizeModeAtom } from "../../../plugins/layout-random-rects/cellSizeMode";
import { queryParamsAtom, undoAtom } from "../queryParams";
import { resetByEventAtom } from "../reroll";

// URL (location / history) を差し替えて、atom がプラグインの状態を通して URL を読み書きするところまで確かめる
const location = { href: "", pathname: "/" };

const setUrl = (query: string) => {
  location.href = `http://localhost/${query}`;
};
const currentParams = () => new URL(location.href).searchParams;

beforeEach(() => {
  vi.stubGlobal("document", { location });
  vi.stubGlobal("history", {
    state: null,
    replaceState: (_state: unknown, _title: string, url: string) => {
      location.href = `http://localhost${url}`;
    },
  });
  vi.stubGlobal("window", { addEventListener: () => {}, removeEventListener: () => {} });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const legacy = (over: Partial<LegacyGameStatus>): LegacyGameStatus => ({
  seed: 5,
  extraBoardSeeds: [],
  mode: {
    pointsCalculate: "count",
    cellSize: "random",
    boardSize: 4,
    boardCount: 1,
    allowSameElementOccurrence: false,
    seedScope: "shared",
    keepMarksOnSeedChange: false,
  },
  color: { default: { hiddenBoardBits: 0 }, colors: ["#fc5f5f", "#5661fb", "#befeee"] },
  marks: [],
  customPoints: [],
  ...over,
});

// seed 5 / 4x4 / random の配置は 5 タイル (anchor 0, 3, 7, 11, 12)。migrateLegacy.test.ts で手計算済み
const ANCHORS = [0, 3, 7, 11, 12];
type Store = ReturnType<typeof createStore>;
/** 1 枚目の塗りを、5 タイルの anchor の並び (旧 marks の先頭 5 個と同じ並び) で読む */
const paintedOrder = (store: Store) => {
  const row = store.get(fillPlugin.stateAtom)[0] ?? [];
  return ANCHORS.map((key) => row[key] ?? 0);
};

const paintedLegacy = () =>
  legacy({ marks: [[1, 2, 3, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3]], customPoints: [4] });

describe("旧 URL を開いて操作する", () => {
  test("random モードの塗りが同じ並びで読め、書き込みは v4 になる", () => {
    setUrl(`?s=${encodeToBase64Url(paintedLegacy())}`);
    const store = createStore();

    expect(paintedOrder(store)).toEqual([1, 2, 3, 1, 2]);
    expect(store.get(cellSizeModeAtom)).toBe("random");
    expect(store.get(fillPlugin.stateAtom)).toEqual([
      [1, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 1, 2, 0, 0, 0],
    ]);

    // 3 番目のタイル (anchor 7) を 0 にする
    paintTiles(store, 0, [7], 0);
    const raw = currentParams().get("s")!;
    expect(Uint8Array.fromBase64(raw, { alphabet: "base64url" })[0]).toBe(4);
    expect(paintedOrder(store)).toEqual([1, 2, 0, 1, 2]);
    expect(store.get(customPointsPlugin.stateAtom)).toEqual([4]);

    // 別のストア (= ページを開き直した状態) でも同じ
    expect(paintedOrder(createStore())).toEqual([1, 2, 0, 1, 2]);

    store.set(undoAtom);
    expect(paintedOrder(store)).toEqual([1, 2, 3, 1, 2]);
  });

  test("?game-status= (JSON) は読んだあと、最初の書き込みで ?s= に書き換わる", () => {
    const json = new TextEncoder().encode(JSON.stringify(paintedLegacy())).toBase64();
    setUrl(`?game-status=${encodeURIComponent(json)}`);
    const store = createStore();

    expect(paintedOrder(store)).toEqual([1, 2, 3, 1, 2]);
    expect(currentParams().get("game-status")).not.toBeNull();

    store.set(scorePlugin.stateAtom, "size");
    expect(currentParams().get("game-status")).toBeNull();
    expect(currentParams().get("s")).not.toBeNull();
    expect(paintedOrder(store)).toEqual([1, 2, 3, 1, 2]);
  });

  test("盤サイズ変更のリセット: 塗りと得点 (round) は消え、集計の設定 (persistent) は残る", () => {
    setUrl(
      `?s=${encodeToBase64Url(legacy({ ...paintedLegacy(), mode: { ...paintedLegacy().mode, pointsCalculate: "size" } }))}`,
    );
    const store = createStore();
    store.set(boardSizeAtom, 5);
    store.set(resetByEventAtom, { kind: "layout" });

    expect(store.get(boardSizeAtom)).toBe(5);
    expect(paintedOrder(store)).toEqual([0, 0, 0, 0, 0]);
    expect(store.get(customPointsPlugin.stateAtom)).toEqual([]);
    expect(store.get(scorePlugin.stateAtom)).toBe("size");
  });

  test("シード変更のリセット: 塗りを残す設定のときは何も消さない", () => {
    const keep = paintedLegacy();
    keep.mode.keepMarksOnSeedChange = true;
    setUrl(`?s=${encodeToBase64Url(keep)}`);
    const store = createStore();
    store.set(resetByEventAtom, { kind: "reseed", layoutSeedDependent: true });
    expect(paintedOrder(store)).toEqual([1, 2, 3, 1, 2]);

    const status = structuredClone(store.get(queryParamsAtom));
    status.core.keepRoundOnReseed = false;
    store.set(queryParamsAtom, status);
    store.set(resetByEventAtom, { kind: "reseed", layoutSeedDependent: true });
    expect(paintedOrder(store)).toEqual([0, 0, 0, 0, 0]);
    expect(store.get(customPointsPlugin.stateAtom)).toEqual([]);
  });

  test("セルの大きさの 3 択は layoutTag と squareOnly に保存される", () => {
    setUrl("");
    const store = createStore();
    expect(store.get(cellSizeModeAtom)).toBe("normal");
    store.set(cellSizeModeAtom, "random-square");
    expect(store.get(queryParamsAtom).core.layoutTag).toBe(2);
    expect(store.get(cellSizeModeAtom)).toBe("random-square");
    store.set(cellSizeModeAtom, "random");
    expect(store.get(cellSizeModeAtom)).toBe("random");
    store.set(cellSizeModeAtom, "normal");
    expect(store.get(queryParamsAtom).core.layoutTag).toBe(1);
    expect(store.get(cellSizeModeAtom)).toBe("normal");
  });
});
