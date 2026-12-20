import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { describe, expect, test } from "vite-plus/test";

import { shapesPlugin } from "#/plugin.ts";
import { emptyShapesState, NO_EFFECTS, shapesStateCodec, type ShapesState } from "#/state.ts";

describe("宣言", () => {
  test("ルールとして、2 枚の盤面・単位マス・6 以上・2 チーム・盤面ごとの種を条件にする", () => {
    expect(shapesPlugin.slot).toBe("rule");
    expect(shapesPlugin.tag).toBe(32);
    expect(shapesPlugin.conditions).toEqual([
      { kind: "board-count", equals: 2 },
      { kind: "unit-cells" },
      { kind: "board-size-at-least", min: 6 },
      { kind: "team-count", equals: 2 },
      { kind: "per-board-seed" },
    ]);
  });

  test("状態はバイト列に書いて読むと同じになる", () => {
    const state: ShapesState = {
      ...emptyShapesState(),
      scores: [12, 4],
      obstacles: [[3], [7, 9]],
      invincible: [[], [8]],
      reset: { status: "granted", holder: 2, rights: [1, 0] },
      champion: 0,
      batch: 7,
      log: [
        { batch: 6, team: 2, shape: "plus", points: 3, consumed: [8, 13, 14, 15, 20] },
        { batch: 7, team: 1, shape: "hold", points: 2, consumed: [1, 3] },
      ],
      pending: {
        team: 1,
        effects: {
          ...NO_EFFECTS,
          picksLeft: 1,
          clearsObstacles: true,
          obstacleCenters: [7],
          randomTakes: 1,
        },
        waiting: [2],
      },
    };
    const bytes = Uint8Array.from(encodeToBytes(shapesStateCodec, state));
    expect(decodeFromBytes(shapesStateCodec, bytes)).toEqual(state);
  });
});
