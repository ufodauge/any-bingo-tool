import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { keyedRowsState } from "@any-bingo/contract/keyed.ts";
import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { definePlugin } from "@any-bingo/contract/plugin.ts";
import { tileBoundPort } from "@any-bingo/contract/ports/tileBound.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { createHarness } from "@any-bingo/engine/testing/harness.ts";
import { describe, expect, test } from "vite-plus/test";

import { withCarried } from "#/kept.ts";
import { tileMovePlugin } from "#/plugin.ts";
import { tileMoveState, type KeptTags } from "#/state.ts";

const TILE_MOVE_TAG = tileMovePlugin.tag!;

const bound = (id: string, tag: number, icon: "hash" | "eye") =>
  erasePlugin(
    definePlugin<{ readonly state: number[][] }>({
      id,
      tag,
      label: id,
      icon,
      state: keyedRowsState({
        keySpace: "tile",
        lifetime: "round",
        valueMax: 8,
        movesWithTile: true,
      }),
    }),
  );

const contextWith = (
  kept: KeptTags,
  plugins = [bound("alpha", 41, "hash"), bound("beta", 42, "eye")],
) =>
  createHarness({
    plugins: [erasePlugin(tileMovePlugin), ...plugins],
    sections: { [TILE_MOVE_TAG]: kept },
  }).contextFor(tileMovePlugin);

const carryIntent = (kept: KeptTags, tag: number, value: boolean) =>
  tileMovePlugin.handleIntent?.(
    contextWith(kept),
    { kind: "carry", tag },
    { kind: "boolean", value },
  );

describe("マスを動かす機能", () => {
  test("マスに付く機能が口で渡され、設定にアイコンと名前で並ぶ。既定は全部動かす", () => {
    const ctx = contextWith([]);

    expect(ctx.read(tileBoundPort).features.map(({ tag, label }) => [tag, label])).toEqual([
      [41, "alpha"],
      [42, "beta"],
    ]);
    const [group] = tileMovePlugin.views!.settings!(ctx);
    expect(group).toMatchObject({
      kind: "group",
      children: [
        { kind: "toggle", icon: "hash", label: "alpha", pressed: true },
        { kind: "toggle", icon: "eye", label: "beta", pressed: true },
      ],
    });
  });

  test("残す機能に選んだものは、押されていない", () => {
    const [group] = tileMovePlugin.views!.settings!(contextWith([42]));
    expect(group).toMatchObject({
      children: [{ pressed: true }, { pressed: false }],
    });
  });

  test("マスに付く機能が無いときは、設定に何も出さない", () => {
    expect(tileMovePlugin.views!.settings!(contextWith([], []))).toEqual([]);
  });

  test("切り替えは、残す機能の並びを昇順で書く", () => {
    expect(carryIntent([], 42, false)).toEqual([{ kind: "set-state", value: [42] }]);
    expect(carryIntent([42], 41, false)).toEqual([{ kind: "set-state", value: [41, 42] }]);
    expect(carryIntent([41, 42], 41, true)).toEqual([{ kind: "set-state", value: [42] }]);
  });

  test("真偽でない入力は、何もしない", () => {
    expect(
      tileMovePlugin.handleIntent?.(contextWith([]), { kind: "carry", tag: 41 }, NO_INPUT),
    ).toEqual([]);
  });

  test("残す機能の並びは往復し、動かす機能が宣言から読める", () => {
    expect(
      decodeFromBytes(
        tileMoveState.codec,
        Uint8Array.from(encodeToBytes(tileMoveState.codec, [3, 24])),
      ),
    ).toEqual([3, 24]);
    expect(tileMovePlugin.tileMove?.keptTags([3, 24])).toEqual([3, 24]);
  });

  test("残す機能を足す・外す", () => {
    expect(withCarried([3, 24], 12, false)).toEqual([3, 12, 24]);
    expect(withCarried([3, 24], 3, true)).toEqual([24]);
    expect(withCarried([], 3, true)).toEqual([]);
  });
});
