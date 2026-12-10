import { describe, expect, test } from "vite-plus/test";

import { COLORS_MAX, CUSTOM_POINT_MAX } from "../../core/state/limits";
import type { GameStatus } from "../../core/state/status";
import { SplitMix64 } from "../../libs/random";
import { codecPlugins } from "../codecRegistry";
import {
  concealPlugin,
  customPointsPlugin,
  fillPlugin,
  gameStatusCodec,
  layoutRandomRectsPlugin,
  outlinePlugin,
  plugins,
  scorePlugin,
  wallsPlugin,
} from "../registry";
import { decodeStatus, encodeStatus } from "../statusCodec";

// SplitMix64 で作るランダムな状態。seed が同じなら同じ状態になるので、失敗しても再現できる
const randomStatus = (seed: number): GameStatus => {
  const rng = new SplitMix64(seed);
  const int = (min: number, max: number) => rng.nextInt(min, max + 1); // 両端を含む
  const chance = (p: number) => rng.next() < p;

  const size = int(3, 9);
  const boardCount = int(1, 2) as 1 | 2;
  const paletteLength = int(0, COLORS_MAX);
  const palette = Array.from(
    { length: paletteLength },
    () => `#${int(0, 0xffffff).toString(16).padStart(6, "0")}`,
  );

  const rate = [0, 0.05, 0.3, 0.7, 1][int(0, 4)]!;
  const rows = Array.from({ length: int(0, boardCount) }, () =>
    Array.from({ length: size * size }, () =>
      paletteLength > 0 && chance(rate) ? int(1, paletteLength) : 0,
    ),
  );

  const outlineRows = Array.from({ length: int(0, boardCount) }, () =>
    Array.from({ length: size * size }, () =>
      paletteLength > 0 && chance(rate / 2) ? int(1, paletteLength) : 0,
    ),
  );

  const edgeCount = 2 * size * (size + 1);
  const wallRows = Array.from({ length: int(0, boardCount) }, () =>
    Array.from({ length: edgeCount }, () =>
      paletteLength > 0 && chance(rate / 3) ? int(1, paletteLength) : 0,
    ),
  );

  return {
    core: {
      seed: chance(0.1) ? Number.MAX_SAFE_INTEGER - int(0, 5) : int(0, 999999),
      extraBoardSeeds: Array.from({ length: int(0, 1) }, () => int(0, 999999)),
      boardSize: size,
      boardCount,
      seedScope: chance(0.5) ? "shared" : "per-board",
      keepRoundOnReseed: chance(0.5),
      allowSameElementOccurrence: chance(0.5),
      palette,
      layoutTag: [layoutRandomRectsPlugin.tag!, 1][int(0, 1)]!,
    },
    sections: {
      [fillPlugin.tag!]: rows,
      [outlinePlugin.tag!]: outlineRows,
      [wallsPlugin.tag!]: wallRows,
      [concealPlugin.tag!]: int(0, 3),
      [scorePlugin.tag!]: chance(0.5) ? "count" : "size",
      [customPointsPlugin.tag!]: Array.from({ length: int(0, 4) }, () =>
        chance(0.3) ? 0 : int(-CUSTOM_POINT_MAX, CUSTOM_POINT_MAX),
      ),
      [layoutRandomRectsPlugin.tag!]: { squareOnly: chance(0.5) },
    },
  };
};

// 書き込みで正規化される分 (末尾の全て 0 のボード・末尾の 0 の得点・既定値と同じセクション) を取り除いた期待値
const canonical = (status: GameStatus): GameStatus => {
  const sections: Record<number, unknown> = {};
  const rows = [...(status.sections[fillPlugin.tag!] as number[][])];
  while (rows.length > 0 && rows.at(-1)!.every((v) => v === 0)) rows.pop();
  if (rows.length > 0) sections[fillPlugin.tag!] = rows;
  const outlineRows = [...(status.sections[outlinePlugin.tag!] as number[][])];
  while (outlineRows.length > 0 && outlineRows.at(-1)!.every((v) => v === 0)) outlineRows.pop();
  if (outlineRows.length > 0) sections[outlinePlugin.tag!] = outlineRows;
  const wallRows = [...(status.sections[wallsPlugin.tag!] as number[][])];
  while (wallRows.length > 0 && wallRows.at(-1)!.every((v) => v === 0)) wallRows.pop();
  if (wallRows.length > 0) sections[wallsPlugin.tag!] = wallRows;
  if (status.sections[concealPlugin.tag!] !== 0) {
    sections[concealPlugin.tag!] = status.sections[concealPlugin.tag!];
  }
  if (status.sections[scorePlugin.tag!] !== "count") {
    sections[scorePlugin.tag!] = status.sections[scorePlugin.tag!];
  }
  const points = [...(status.sections[customPointsPlugin.tag!] as number[])];
  while (points.length > 0 && points.at(-1) === 0) points.pop();
  if (points.length > 0) sections[customPointsPlugin.tag!] = points;
  if ((status.sections[layoutRandomRectsPlugin.tag!] as { squareOnly: boolean }).squareOnly) {
    // 既定値 (正方形のみ) は書かない
  } else {
    sections[layoutRandomRectsPlugin.tag!] = { squareOnly: false };
  }
  return { core: status.core, sections };
};

describe("v4 の往復 (実際のプラグイン)", () => {
  test("ランダムな状態 500 通りが往復する", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const status = randomStatus(seed);
      const bytes = gameStatusCodec.encode(status);
      const decoded = gameStatusCodec.decode(bytes);
      expect(decoded, `seed ${seed}`).toEqual(canonical(status));
      // 読み込んだ結果を書き直しても同じ byte 列になる (書き込みが正規形)
      expect(Array.from(gameStatusCodec.encode(decoded)), `seed ${seed}`).toEqual(
        Array.from(bytes),
      );
    }
  });

  test("?s= の値 (base64url) で往復し、書き込みは常に v4", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const status = randomStatus(seed);
      const raw = encodeStatus(status);
      expect(raw).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(Uint8Array.fromBase64(raw, { alphabet: "base64url" })[0]).toBe(4);
      expect(decodeStatus(raw)).toEqual(canonical(status));
    }
  });

  test("パレットの個数を超える色番号は読み込み後も保たれる (番号の解釈は UI 側)", () => {
    const status = randomStatus(3);
    status.core.palette = ["#111111"];
    status.sections[fillPlugin.tag!] = [[0, 8, 1]];
    expect(
      gameStatusCodec.decode(gameStatusCodec.encode(status)).sections[fillPlugin.tag!],
    ).toEqual([[0, 8, 1]]);
  });

  test("registry の並びは tag の昇順で重複がない", () => {
    const tags = plugins.flatMap((p) => (p.tag === undefined ? [] : [p.tag]));
    expect(tags).toEqual(tags.toSorted((a, b) => a - b));
    expect(new Set(tags).size).toBe(tags.length);
    expect(tags).toEqual([1, 2, 3, 10, 11, 12, 13, 20, 21, 22]);
  });

  test("画面の registry と codec の registry は、tag を持つプラグインの並びが同じ", () => {
    const stateful = (list: readonly { id: string; tag?: number }[]) =>
      list.flatMap((p) => (p.tag === undefined ? [] : [[p.id, p.tag]]));
    expect(stateful(plugins)).toEqual(stateful(codecPlugins));
  });
});
