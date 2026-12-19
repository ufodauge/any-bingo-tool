import { createStore } from "jotai";
import { describe, expect, test, vi } from "vite-plus/test";

import {
  chooseNumber,
  chooseTool,
  currentStatus,
  dragAcross,
  edgeAt,
  encodedStatusInPageUrl,
  gameWith,
  intentTo,
  openPageAt,
  stubBrowser,
  tileAt,
} from "#/app/__tests__/support.tsx";
import { LAYOUT_RANDOM_RECTS_ID } from "#/app/plugins.ts";
import { builtinRegistry } from "#/app/registry.ts";
import { togglePluginAtom } from "#/app/scope.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { defaultGameStatus, statusCodec } from "#/app/statusCodec.ts";
import { withLayoutMode } from "#/app/statusEdits.ts";

stubBrowser();

const tagOf = (id: string): number => builtinRegistry.pluginById(id)!.tag!;

const PAINT_RED = { kind: "choose-paint-color" } as const;

const richGame = () => {
  const store = gameWith((status) => ({
    ...status,
    core: {
      ...status.core,
      boardSize: 5,
      boardCount: 2,
      seedScope: "per-board",
      extraBoardSeeds: [77],
      keepRoundOnReseed: true,
      ruleTag: tagOf("rule-bingo"),
      palette: [
        { color: "#112233", owner: 2 },
        { color: "#445566", owner: 1 },
        { color: "#778899", owner: 0 },
      ],
    },
  }));
  for (const id of ["walls", "pieces", "custom-points", "conceal", "score", "outline"]) {
    store.set(togglePluginAtom, id);
  }
  chooseNumber(store, "fill", PAINT_RED, 2);
  chooseTool(store, "fill.paint");
  dragAcross(store, "fill.paint", [tileAt(0, 0), tileAt(0, 1), tileAt(1, 7)]);
  chooseNumber(store, "walls", PAINT_RED, 3);
  chooseTool(store, "walls.draw");
  dragAcross(store, "walls.draw", [edgeAt(0, 2), edgeAt(0, 3)]);
  chooseTool(store, "pieces.place");
  dragAcross(store, "pieces.place", [tileAt(1, 12)]);
  intentTo(store, "custom-points", { kind: "step", teamIndex: 1, delta: 4 }, { kind: "none" });
  intentTo(
    store,
    "conceal",
    { kind: "hide-board", boardIndex: 1 },
    { kind: "boolean", value: true },
  );
  intentTo(store, "score", { kind: "choose-count-mode" }, { kind: "number", value: 1 });
  return store;
};

const reopenedFromUrl = () => createStore().get(gameStatusAtom);

describe("状態の URL (形式 v10)", () => {
  test("マスを動かすときに残す機能の選択が、URL に入って往復できる", () => {
    const store = gameWith((status) => status);
    intentTo(
      store,
      "tile-move",
      { kind: "carry", tag: tagOf("pieces") },
      { kind: "boolean", value: false },
    );
    intentTo(
      store,
      "tile-move",
      { kind: "carry", tag: tagOf("fill") },
      { kind: "boolean", value: false },
    );

    const status = currentStatus(store);

    expect(status.sections[tagOf("tile-move")]).toEqual(
      [tagOf("fill"), tagOf("pieces")].toSorted((a, b) => a - b),
    );
    expect(reopenedFromUrl()).toEqual(status);
  });

  test("残す機能を動かす機能に戻すと、選択から外れる", () => {
    const store = gameWith((status) => status);
    intentTo(
      store,
      "tile-move",
      { kind: "carry", tag: tagOf("pieces") },
      { kind: "boolean", value: false },
    );

    intentTo(
      store,
      "tile-move",
      { kind: "carry", tag: tagOf("pieces") },
      { kind: "boolean", value: true },
    );

    expect(currentStatus(store).sections[tagOf("tile-move")] ?? []).toEqual([]);
  });

  test("core・色の持ち主・ルールの選択・各プラグインの状態をまとめて往復できる", () => {
    const status = currentStatus(richGame());

    expect(status.sections[tagOf("fill")]).toBeDefined();
    expect(status.sections[tagOf("walls")]).toBeDefined();
    expect(status.sections[tagOf("pieces")]).toBeDefined();
    expect(reopenedFromUrl()).toEqual(status);
  });

  test("パレットの持ち主とルールの選択が URL に残る", () => {
    richGame();
    const { core } = reopenedFromUrl();

    expect(core.palette.map(({ owner }) => owner)).toEqual([2, 1, 0]);
    expect(core.ruleTag).toBe(tagOf("rule-bingo"));
    expect(core.boardCount).toBe(2);
    expect(core.seedScope).toBe("per-board");
    expect(core.extraBoardSeeds).toEqual([77]);
    expect(core.keepRoundOnReseed).toBe(true);
  });

  test("プラグインの状態は、そのプラグインの tag のセクションとして URL に入る", () => {
    richGame();
    const reopened = reopenedFromUrl();

    expect(reopened.sections[tagOf("custom-points")]).toEqual([0, 4]);
    expect(reopened.sections[tagOf("conceal")]).toBe(2);
    expect(reopened.sections[tagOf("score")]).toBe("size");
  });

  test("配置のプラグインの選択と、その状態も往復できる", () => {
    const store = gameWith((status) => withLayoutMode(status, "random-square", builtinRegistry));
    const before = currentStatus(store);

    expect(before.core.layoutTag).toBe(tagOf(LAYOUT_RANDOM_RECTS_ID));
    expect(reopenedFromUrl()).toEqual(before);
  });

  test("ページの URL の s パラメータは、今の状態を符号化した文字列になる", () => {
    const store = richGame();

    expect(encodedStatusInPageUrl()).toBe(statusCodec.encodeToBase64Url(currentStatus(store)));
  });

  test("v5 以前の形式の URL は読まず、既定の状態で始める", () => {
    const v5 = Uint8Array.from([5, 0, 0]).toBase64({ alphabet: "base64url", omitPadding: true });
    openPageAt(`?s=${v5}`);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(createStore().get(gameStatusAtom)).toBe(defaultGameStatus);
    expect(errors).toHaveBeenCalled();
  });
});
