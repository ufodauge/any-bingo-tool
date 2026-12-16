import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { describe, expect, test } from "vite-plus/test";

import { composeAppearance, INITIAL_APPEARANCE, selectDecorators } from "#/core/plugin/decorate.ts";
import type { ErasedPlugin, TileContext } from "#/core/plugin/definePlugin.ts";

const tile: Tile = { key: 0, x: 0, y: 0, width: 1, height: 1 };

const ctx = (get: TileContext["get"] = () => undefined as never): TileContext => ({
  boardIndex: 0,
  tile,
  tileIndex: 3,
  iconUrls: [],
  palette: ["#111111"],
  get,
});

const appendingIdToBackground = (id: string, order?: number): ErasedPlugin => ({
  id,
  label: id,
  decorateOrder: order,
  decorateTile: (app) => ({ ...app, background: `${app.background}>${id}` }),
});

describe("selectDecorators", () => {
  test("decorateOrder の昇順、同じなら registry の並び順", () => {
    const plugins = [
      appendingIdToBackground("a", 5),
      appendingIdToBackground("b"),
      appendingIdToBackground("c", 5),
      appendingIdToBackground("d", -1),
    ];
    expect(selectDecorators(plugins).map((p) => p.id)).toEqual(["d", "b", "a", "c"]);
  });

  test("decorateTile を持たないプラグインは含めない", () => {
    expect(
      selectDecorators([{ id: "x", label: "x" }, appendingIdToBackground("a")]).map((p) => p.id),
    ).toEqual(["a"]);
  });
});

describe("composeAppearance", () => {
  test("decorator が無ければ初期の見た目 (未着色・中身はアイコン)", () => {
    expect(composeAppearance([], ctx())).toEqual(INITIAL_APPEARANCE);
    expect(INITIAL_APPEARANCE.background).toBe("var(--color-raised)");
  });

  test("前の decorator の結果を次が受け取る (順序が結果に出る)", () => {
    const base = INITIAL_APPEARANCE.background;
    expect(
      composeAppearance(
        selectDecorators([appendingIdToBackground("late", 1), appendingIdToBackground("early", 0)]),
        ctx(),
      ).background,
    ).toBe(`${base}>early>late`);
  });

  test("各 decorator には ctx.get(自分) の状態が渡る", () => {
    const plugin: ErasedPlugin = {
      id: "s",
      tag: 9,
      label: "s",
      decorateTile: (app, _ctx, state) => ({ ...app, background: String(state) }),
    };
    const get = ((p: { tag?: number }) =>
      p.tag === 9 ? "state-9" : undefined) as TileContext["get"];
    expect(composeAppearance([plugin], ctx(get)).background).toBe("state-9");
  });
});
