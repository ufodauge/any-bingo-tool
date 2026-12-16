import { describe, expect, test } from "vite-plus/test";

import {
  chooseNumber,
  chooseTool,
  currentStatus,
  dragAcross,
  gameWith,
  intentTo,
  stubBrowser,
  tileAt,
  type Store,
} from "#/app/__tests__/support.tsx";
import { builtinRegistry } from "#/app/registry.ts";
import { togglePluginAtom } from "#/app/scope.ts";
import { redoAtom, undoAtom } from "#/app/status.ts";
import { canRedoAtom, canUndoAtom } from "#/core/state/queryParams.ts";

stubBrowser();

const FILL = builtinRegistry.pluginById("fill")!.tag!;
const POINTS = builtinRegistry.pluginById("custom-points")!.tag!;

const paintedKeys = (store: Store): number[] =>
  ((currentStatus(store).sections[FILL] as number[][] | undefined)?.[0] ?? []).flatMap(
    (value, key) => (value === 0 ? [] : [key]),
  );

const paintingGame = (): Store => {
  const store = gameWith((status) => ({ ...status, core: { ...status.core, boardSize: 4 } }));
  chooseNumber(store, "fill", { kind: "choose-paint-color" }, 1);
  chooseTool(store, "fill.paint");
  return store;
};

const stepsUndoneUntilEmpty = (store: Store): number => {
  let steps = 0;
  while (store.get(canUndoAtom)) {
    store.set(undoAtom);
    steps += 1;
  }
  return steps;
};

describe("元に戻す", () => {
  test("ドラッグ 1 回で塗った複数のマスは、履歴の 1 歩になる", () => {
    const store = paintingGame();

    dragAcross(store, "fill.paint", [tileAt(0, 0), tileAt(0, 1), tileAt(0, 2), tileAt(0, 6)]);
    expect(paintedKeys(store)).toEqual([0, 1, 2, 6]);

    store.set(undoAtom);
    expect(paintedKeys(store)).toEqual([]);
    expect(store.get(canUndoAtom)).toBe(false);
  });

  test("別々のドラッグは、別々の履歴の歩になる", () => {
    const store = paintingGame();

    dragAcross(store, "fill.paint", [tileAt(0, 0), tileAt(0, 1)]);
    dragAcross(store, "fill.paint", [tileAt(0, 5), tileAt(0, 6)]);
    expect(paintedKeys(store)).toEqual([0, 1, 5, 6]);

    store.set(undoAtom);
    expect(paintedKeys(store)).toEqual([0, 1]);
    store.set(undoAtom);
    expect(paintedKeys(store)).toEqual([]);
  });

  test("やり直すと、元に戻した塗りが戻る", () => {
    const store = paintingGame();
    dragAcross(store, "fill.paint", [tileAt(0, 3), tileAt(0, 4)]);

    store.set(undoAtom);
    expect(store.get(canRedoAtom)).toBe(true);
    store.set(redoAtom);

    expect(paintedKeys(store)).toEqual([3, 4]);
    expect(store.get(canRedoAtom)).toBe(false);
  });

  test("元に戻したあとに新しく操作すると、やり直しの履歴は消える", () => {
    const store = paintingGame();
    dragAcross(store, "fill.paint", [tileAt(0, 3)]);
    store.set(undoAtom);

    dragAcross(store, "fill.paint", [tileAt(0, 7)]);

    expect(store.get(canRedoAtom)).toBe(false);
    expect(paintedKeys(store)).toEqual([7]);
  });

  test("プラグインの意図 1 回 (点の加算) は、履歴の 1 歩になる", () => {
    const store = gameWith();
    store.set(togglePluginAtom, "custom-points");

    intentTo(store, "custom-points", { kind: "step", teamIndex: 0, delta: 3 }, { kind: "none" });
    expect(currentStatus(store).sections[POINTS]).toEqual([3]);

    expect(stepsUndoneUntilEmpty(store)).toBe(1);
    expect(currentStatus(store).sections[POINTS]).toBeUndefined();
  });

  test("すでに塗ってある色を塗り直しても、履歴は増えない", () => {
    const store = paintingGame();

    dragAcross(store, "fill.paint", [tileAt(0, 0)]);
    dragAcross(store, "fill.paint", [tileAt(0, 0)]);

    expect(paintedKeys(store)).toEqual([0]);
    expect(stepsUndoneUntilEmpty(store)).toBe(1);
  });
});
