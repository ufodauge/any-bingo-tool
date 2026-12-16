import { COLORS_MAX } from "@any-bingo/contract/limits.ts";
import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { describe, expect, test } from "vite-plus/test";

import { codecPlugins, gameStatusCodec } from "#/app/codecRegistry.ts";
import type { TileContext } from "#/core/plugin/definePlugin.ts";
import { createDefaultGameStatus } from "#/core/state/status.ts";
import { removePaletteColor, resetSections } from "#/core/state/transitions.ts";
import { decorateOutline } from "#/plugins/outline/decorate.ts";
import { outlineDef } from "#/plugins/outline/def.ts";

const spec = outlineDef.state!;
const tag = outlineDef.tag!;
const tile = (key: number): Tile => ({ key, x: key, y: 0, width: 1, height: 1 });
const ctx = (boardIndex: number, key: number): TileContext => ({
  boardIndex,
  tile: tile(key),
  tileIndex: key,
  iconUrls: [],
  palette: ["#ff0000", "#00ff00"],
  get: () => undefined as never,
});
const base = { background: "var(--color-raised)", content: { kind: "icon" } } as const;

describe("decorateOutline", () => {
  const rows = [[0, 1, 2, 3], [2]];

  test("値 n の縁どりは palette[n - 1] の ring。背景と中身は触らない", () => {
    const out = decorateOutline(base, ctx(0, 1), rows);
    expect(out.ring).toEqual({ color: "#ff0000" });
    expect(out.background).toBe(base.background);
    expect(out.content).toBe(base.content);
    expect(decorateOutline(base, ctx(1, 0), rows).ring).toEqual({ color: "#00ff00" });
  });

  test("0・行やキーが無い・パレットに無い番号は ring を付けない", () => {
    expect(decorateOutline(base, ctx(0, 0), rows)).toBe(base);
    expect(decorateOutline(base, ctx(0, 9), rows)).toBe(base);
    expect(decorateOutline(base, ctx(5, 0), rows)).toBe(base);
    expect(decorateOutline(base, ctx(0, 3), rows)).toBe(base);
  });

  test("伏せた見た目を受け取っても ring は付き、伏せは残る", () => {
    const concealed = { ...base, content: { kind: "concealed", label: "7" } } as const;
    const out = decorateOutline(concealed, ctx(0, 2), rows);
    expect(out.ring).toEqual({ color: "#00ff00" });
    expect(out.content).toBe(concealed.content);
  });
});

describe("縁どりの状態", () => {
  test("tag は 20、scope は tiles", () => {
    expect(tag).toBe(20);
    expect(spec.scope).toBe("tiles");
  });

  test("codec の往復 (ランダムな状態を URL の全体で)", () => {
    const rng = new SplitMix64(20);
    for (let n = 0; n < 200; n++) {
      const size = rng.nextInt(3, 10);
      const boardCount = rng.nextInt(1, 3) as 1 | 2;
      const rate = [0.05, 0.3, 1][rng.nextInt(0, 3)]!;
      const rows = Array.from({ length: rng.nextInt(1, boardCount + 1) }, () =>
        Array.from({ length: size * size }, () =>
          rng.next() < rate ? rng.nextInt(1, COLORS_MAX + 1) : 0,
        ),
      );
      while (rows.length > 0 && rows.at(-1)!.every((v) => v === 0)) rows.pop();
      const status = createDefaultGameStatus(1);
      status.core.boardSize = size;
      status.core.boardCount = boardCount;
      status.core.palette = Array.from({ length: COLORS_MAX }, () => "#123456");
      if (rows.length > 0) status.sections[tag] = rows;
      const decoded = gameStatusCodec.decode(gameStatusCodec.encode(status));
      expect(decoded.sections[tag], `case ${n}`).toEqual(status.sections[tag]);
    }
  });

  test("色の削除: 消した色は 0、後ろの色は番号を詰める", () => {
    const status = createDefaultGameStatus(1);
    status.core.palette = ["#111111", "#222222", "#333333"];
    status.sections[tag] = [[0, 1, 2, 3, 2, 1]];
    const out = removePaletteColor(status, 1, codecPlugins);
    expect(out.core.palette).toEqual(["#111111", "#333333"]);
    expect(out.sections[tag]).toEqual([[0, 1, 0, 2, 0, 1]]);
  });
});

describe("シード変更でのリセット", () => {
  const filled = () => {
    const status = createDefaultGameStatus(1);
    status.sections[tag] = [
      [1, 0, 2],
      [3, 0, 0],
    ];
    return status;
  };

  test("分割が変わるシード変更 (random 系) では全ボード消える", () => {
    const out = resetSections(
      filled(),
      { kind: "reseed", layoutSeedDependent: true },
      codecPlugins,
    );
    expect(out.sections[tag]).toEqual([]);
  });

  test("通常配置のシード変更 (塗りを残さない設定でも) では残る", () => {
    for (const keep of [false, true]) {
      const status = filled();
      status.core.keepRoundOnReseed = keep;
      const out = resetSections(
        status,
        { kind: "reseed", layoutSeedDependent: false },
        codecPlugins,
      );
      expect(out.sections[tag]).toEqual(status.sections[tag]);
    }
  });

  test("盤サイズ・レイアウトの変更では消える", () => {
    const out = resetSections(filled(), { kind: "layout" }, codecPlugins);
    expect(out.sections[tag]).toEqual([]);
  });
});
