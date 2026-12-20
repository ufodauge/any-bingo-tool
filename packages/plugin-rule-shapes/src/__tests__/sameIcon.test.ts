import type { TileDecoration } from "@any-bingo/contract/appearance.ts";
import { definePlugin, erasePlugin, type AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import {
  EMPTY_TILE_APPEARANCE,
  inLayerOrder,
  mergeTileAppearance,
} from "@any-bingo/engine/appearance.ts";
import { iconsNamed } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { SIDE, contextWith, declared, rowWith, setStateOf, unitTile } from "#/__tests__/support.ts";
import { DEFAULT_EFFECT_SETUP, withShapeEffect } from "#/effects.ts";
import { shapesMessages } from "#/messages.ts";
import { shapesPlugin } from "#/plugin.ts";

describe("そろえたアイコンの表示", () => {
  const ICONS = iconsNamed(["a", "b", "c"]);
  const contentAt = (ctx: ReturnType<typeof contextWith>, boardIndex: number, key: number) =>
    shapesPlugin.decorateTile?.(ctx, { boardIndex, tile: unitTile(key), tileIndex: key })?.content;

  const allKeys = Array.from({ length: SIDE * SIDE }, (_, key) => key);

  test("そろえている間は、対象の盤面の同一にするマスだけが同じアイコンになり、もう一方の盤面は変わらない", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 2, keys: allKeys, roundsLeft: 2 }] },
      [],
      ICONS,
    );
    const keys = Array.from({ length: SIDE * SIDE }, (_, key) => key);
    expect(keys.map((key) => contentAt(ctx, 1, key))).toEqual(
      keys.map(() => ({ kind: "resource", index: 2 })),
    );
    expect(keys.map((key) => contentAt(ctx, 0, key))).toEqual(keys.map(() => undefined));
  });

  test("同一にするマスが一部なら、選ばれていないマスは変わらない", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 2, keys: [3, 7], roundsLeft: 2 }] },
      [],
      ICONS,
    );
    expect(allKeys.filter((key) => contentAt(ctx, 1, key) !== undefined)).toEqual([3, 7]);
  });

  test("そろえていないときと、アイコンが無くなったときは、マスの中身を変えない", () => {
    expect(contentAt(contextWith({}, [], ICONS), 0, 0)).toBeUndefined();
    const gone = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 5, keys: [0], roundsLeft: 2 }] },
      [],
      ICONS,
    );
    expect(contentAt(gone, 0, 0)).toBeUndefined();
  });

  test("アイコンの上書きより後、伏せるより前に重なる", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 1, keys: [0], roundsLeft: 1 }] },
      [],
      ICONS,
    );
    const stub = (id: string, layer: "content" | "cover") =>
      erasePlugin(definePlugin({ id, label: id, icon: "hash", layer }));
    const replaced = stub("replaced", "content");
    const covered = stub("covered", "cover");
    const shapes = erasePlugin(shapesPlugin);
    const decorations = new Map<AnyPluginDefinition, TileDecoration | undefined>([
      [replaced, { content: { kind: "resource", index: 0 } }],
      [covered, { content: { kind: "concealed", label: "0" } }],
      [
        shapes,
        shapesPlugin.decorateTile?.(ctx, { boardIndex: 1, tile: unitTile(0), tileIndex: 0 }),
      ],
    ]);
    const contentOf = (plugins: readonly AnyPluginDefinition[]) =>
      inLayerOrder(plugins).reduce(
        (appearance, plugin) => mergeTileAppearance(appearance, decorations.get(plugin) ?? {}),
        EMPTY_TILE_APPEARANCE,
      ).content;
    expect(contentOf([replaced, shapes])).toEqual({ kind: "resource", index: 1 });
    expect(contentOf([shapes, covered, replaced])).toEqual({ kind: "concealed", label: "0" });
  });

  test("残りのラウンド数を、そろえられた盤面のチームの列の記録の後ろに出す", () => {
    const ctx = contextWith(
      { sameIcons: [{ boardIndex: 1, icon: 0, keys: [0], roundsLeft: 2 }] },
      [],
      ICONS,
    );
    const nodes = shapesPlugin.views?.teamColumn?.(ctx, 1) ?? [];
    expect(nodes.at(-1)).toEqual({
      kind: "counter",
      label: shapesMessages.sameIconLeft,
      value: 2,
    });
    expect(shapesPlugin.views?.teamColumn?.(ctx, 0)).toHaveLength(nodes.length - 1);
  });

  test("形を確定したラウンドの結果は、1 回の書き込みで状態に入る", () => {
    const effectSetup = withShapeEffect(DEFAULT_EFFECT_SETUP, "cube", "same-icon");
    const painted = [rowWith({ 0: 1, 1: 1, 6: 1 }), rowWith({})];
    const ctx = contextWith(
      { ...declared(1, [{ team: 1, boardIndex: 0, key: 7 }]), effectSetup },
      painted,
      ICONS,
    );
    const ops = shapesPlugin.handleIntent!(
      ctx,
      { kind: "turn", intent: { kind: "confirm-draft" } },
      NO_INPUT,
    );
    expect(ops.filter((op) => op.kind === "set-state")).toHaveLength(1);
    expect(setStateOf(ops).sameIcons).toMatchObject([
      { boardIndex: 1, roundsLeft: effectSetup.sameIconRounds },
    ]);
  });
});
