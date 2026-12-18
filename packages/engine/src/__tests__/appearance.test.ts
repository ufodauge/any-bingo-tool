import type { TileDecoration } from "@any-bingo/contract/appearance.ts";
import type { DecorationLayer } from "@any-bingo/contract/appearance.ts";
import { paletteColor, tokenColor } from "@any-bingo/contract/color.ts";
import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { scopeOf } from "#/__tests__/support.ts";
import { edgeAppearanceOf, featureTileAppearanceOf, tileAppearanceOf } from "#/appearance.ts";

const AT = { boardIndex: 0, tile: { key: 0, x: 0, y: 0, width: 1, height: 1 }, tileIndex: 0 };

const decorator = (id: string, layer: DecorationLayer | undefined, decoration: TileDecoration) =>
  erasePlugin(
    definePlugin({
      id,
      label: id,
      icon: "hash",
      enabledByDefault: true,
      layer,
      decorateTile: () => decoration,
    }),
  );

describe("機能を絞った見た目", () => {
  const tagged = (id: string, tag: number, decoration: TileDecoration) =>
    erasePlugin(
      definePlugin({
        id,
        tag,
        label: id,
        icon: "hash",
        enabledByDefault: true,
        decorateTile: () => decoration,
      }),
    );
  const scope = scopeOf({
    plugins: [
      tagged("paint", 10, { background: paletteColor(1) }),
      tagged("ring", 20, { ring: paletteColor(2) }),
      tagged("badge", 22, { badges: [{ id: "b" }] }),
    ],
  });

  test("選んだ tag の機能の層だけを重ねる", () => {
    expect(featureTileAppearanceOf(scope, AT, [10, 22])).toEqual({
      background: paletteColor(1),
      badges: [{ id: "b" }],
      marks: [],
    });
    expect(featureTileAppearanceOf(scope, AT, [20]).background).toBeUndefined();
  });

  test("何も選ばなければ、何も重ならない", () => {
    expect(featureTileAppearanceOf(scope, AT, [])).toEqual({ badges: [], marks: [] });
  });

  test("全部を選ぶと、全体の見た目と同じになる", () => {
    expect(featureTileAppearanceOf(scope, AT, [10, 20, 22])).toEqual(tileAppearanceOf(scope, AT));
  });
});

describe("見た目の合成", () => {
  test("後のものが、背景・輪・中身の欄ごとに勝つ", () => {
    const scope = scopeOf({
      plugins: [
        decorator("first", "paint", { background: paletteColor(1), ring: paletteColor(1) }),
        decorator("second", "paint", { background: paletteColor(2) }),
      ],
    });
    expect(tileAppearanceOf(scope, AT)).toMatchObject({
      background: paletteColor(2),
      ring: paletteColor(1),
    });
  });

  test("メモを伏せる宣言は、重ねた結果に 1 つでもあれば残る", () => {
    const scope = (hides: boolean) =>
      scopeOf({
        plugins: [
          decorator("hider", "cover", hides ? { hidesNote: true } : {}),
          decorator("noter", "mark", { note: "あ" }),
        ],
      });
    expect(tileAppearanceOf(scope(true), AT)).toMatchObject({ note: "あ", hidesNote: true });
    expect(tileAppearanceOf(scope(false), AT).hidesNote).toBeUndefined();
  });

  test("メモは、後のものが勝つ", () => {
    const scope = scopeOf({
      plugins: [
        decorator("a", "mark", { note: "あ" }),
        decorator("b", "mark", { note: "い" }),
        decorator("c", "mark", {}),
      ],
    });
    expect(tileAppearanceOf(scope, AT).note).toBe("い");
  });

  test("予告の色は、後のものが勝つ", () => {
    const scope = scopeOf({
      plugins: [
        decorator("a", "mark", { preview: paletteColor(1) }),
        decorator("b", "mark", { preview: paletteColor(2) }),
      ],
    });
    expect(tileAppearanceOf(scope, AT).preview).toEqual(paletteColor(2));
  });

  test("層の順 (paint, content, cover, mark) に呼び、登録が後でも下の層が先に来る", () => {
    const scope = scopeOf({
      plugins: [
        decorator("cover", "cover", { content: { kind: "concealed", label: "x" } }),
        decorator("content", "content", { content: { kind: "none" } }),
        decorator("paint", "paint", { background: tokenColor("unpainted") }),
      ],
    });
    expect(tileAppearanceOf(scope, AT).content).toEqual({ kind: "concealed", label: "x" });
  });

  test("同じ層の中は登録順で、後の登録が勝つ", () => {
    const scope = scopeOf({
      plugins: [
        decorator("a", "content", { content: { kind: "none" } }),
        decorator("b", "content", { content: { kind: "concealed", label: "b" } }),
      ],
    });
    expect(tileAppearanceOf(scope, AT).content).toEqual({ kind: "concealed", label: "b" });
  });

  test("バッジは足し合わせ、印は重複を除いて足し合わせる", () => {
    const scope = scopeOf({
      plugins: [
        decorator("a", "mark", { badges: [{ id: "x" }], marks: ["highlight", "draft"] }),
        decorator("b", "mark", { badges: [{ id: "y" }], marks: ["highlight", "obstacle"] }),
      ],
    });
    const appearance = tileAppearanceOf(scope, AT);
    expect(appearance.badges.map(({ id }) => id)).toEqual(["x", "y"]);
    expect(appearance.marks).toEqual(["highlight", "draft", "obstacle"]);
  });

  test("何も足さないプラグインがあっても、何も無い見た目が返る", () => {
    const scope = scopeOf({ plugins: [] });
    expect(tileAppearanceOf(scope, AT)).toEqual({ badges: [], marks: [] });
  });

  test("色は ColorRef のまま返り、無効なプラグインは呼ばれない", () => {
    const off = erasePlugin(
      definePlugin({
        id: "off",
        label: "off",
        icon: "hash",
        decorateTile: () => ({ background: paletteColor(3) }),
      }),
    );
    const scope = scopeOf({ plugins: [off] });
    expect(tileAppearanceOf(scope, AT).background).toBeUndefined();
  });

  test("辺の色も、層の順に後のものが勝つ", () => {
    const edgePlugin = (id: string, layer: DecorationLayer, color: number) =>
      erasePlugin(
        definePlugin({
          id,
          label: id,
          icon: "hash",
          enabledByDefault: true,
          layer,
          decorateEdge: () => ({ color: paletteColor(color) }),
        }),
      );
    const scope = scopeOf({
      plugins: [edgePlugin("late", "mark", 2), edgePlugin("early", "paint", 1)],
    });
    expect(edgeAppearanceOf(scope, 0, 0)).toEqual({ color: paletteColor(2) });
  });
});
