import { COLORS_MAX, CUSTOM_POINT_MAX } from "@any-bingo/contract/limits.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { describe, expect, test } from "vite-plus/test";

import { codecPlugins, gameStatusCodec } from "#/app/codecRegistry.ts";
import { plugins } from "#/app/registry.ts";
import { decodeStatus, encodeStatus } from "#/app/statusCodec.ts";
import { FORMAT_VERSION } from "#/core/state/codec.ts";
import type { GameStatus } from "#/core/state/status.ts";
import { concealPlugin } from "#/plugins/conceal/index.tsx";
import { customPointsPlugin } from "#/plugins/custom-points/index.tsx";
import { fillPlugin } from "#/plugins/fill/index.ts";
import { layoutRandomRectsPlugin } from "#/plugins/layout-random-rects/index.tsx";
import { outlinePlugin } from "#/plugins/outline/index.tsx";
import { scorePlugin } from "#/plugins/score/index.tsx";
import { wallsPlugin } from "#/plugins/walls/index.tsx";

/**
 * @example "AQIDBA"
 * @example "a-b_c"
 * @example "Z"
 */
const BASE64URL = /^[A-Za-z0-9_-]+$/;

const withoutTrailingZeroRows = (rows: readonly number[][]): number[][] => {
  const lastPaintedIndex = rows.findLastIndex((row) => row.some((value) => value !== 0));
  return rows.slice(0, lastPaintedIndex + 1);
};

const withoutTrailingZeros = (values: readonly number[]): number[] => {
  const lastNonZeroIndex = values.findLastIndex((value) => value !== 0);
  return values.slice(0, lastNonZeroIndex + 1);
};

const randomStatus = (seed: number): GameStatus => {
  const rng = new SplitMix64(seed);
  const int = (min: number, max: number) => rng.nextInt(min, max + 1);
  const chance = (p: number) => rng.next() < p;

  const size = int(3, 9);
  const boardCount = int(1, 2) as 1 | 2;
  const paletteLength = int(0, COLORS_MAX);
  const palette = Array.from(
    { length: paletteLength },
    () => `#${int(0, 0xffffff).toString(16).padStart(6, "0")}`,
  );

  const rate = [0, 0.05, 0.3, 0.7, 1][int(0, 4)]!;
  const randomRows = (cellCount: number, paintRate: number) =>
    Array.from({ length: int(0, boardCount) }, () =>
      Array.from({ length: cellCount }, () =>
        paletteLength > 0 && chance(paintRate) ? int(1, paletteLength) : 0,
      ),
    );

  const rows = randomRows(size * size, rate);
  const outlineRows = randomRows(size * size, rate / 2);
  const wallRows = randomRows(2 * size * (size + 1), rate / 3);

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

type SectionEntry = readonly [tag: number, value: unknown];

const sectionUnless = (isDefault: boolean, entry: SectionEntry): SectionEntry[] =>
  isDefault ? [] : [entry];

const canonical = (status: GameStatus): GameStatus => {
  const sectionOf = (tag: number) => status.sections[tag];
  const rowsOf = (tag: number) => withoutTrailingZeroRows(sectionOf(tag) as number[][]);
  const fillRows = rowsOf(fillPlugin.tag!);
  const outlineRows = rowsOf(outlinePlugin.tag!);
  const wallRows = rowsOf(wallsPlugin.tag!);
  const points = withoutTrailingZeros(sectionOf(customPointsPlugin.tag!) as number[]);
  const squareOnly = (sectionOf(layoutRandomRectsPlugin.tag!) as { squareOnly: boolean })
    .squareOnly;
  return {
    core: status.core,
    sections: Object.fromEntries([
      ...sectionUnless(fillRows.length === 0, [fillPlugin.tag!, fillRows]),
      ...sectionUnless(outlineRows.length === 0, [outlinePlugin.tag!, outlineRows]),
      ...sectionUnless(wallRows.length === 0, [wallsPlugin.tag!, wallRows]),
      ...sectionUnless(sectionOf(concealPlugin.tag!) === 0, [
        concealPlugin.tag!,
        sectionOf(concealPlugin.tag!),
      ]),
      ...sectionUnless(sectionOf(scorePlugin.tag!) === "count", [
        scorePlugin.tag!,
        sectionOf(scorePlugin.tag!),
      ]),
      ...sectionUnless(points.length === 0, [customPointsPlugin.tag!, points]),
      ...sectionUnless(squareOnly, [layoutRandomRectsPlugin.tag!, { squareOnly: false }]),
    ]),
  };
};

describe("v5 の往復 (実際のプラグイン)", () => {
  test("ランダムな状態 500 通りが往復する", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const status = randomStatus(seed);
      const bytes = gameStatusCodec.encode(status);
      const decoded = gameStatusCodec.decode(bytes);
      expect(decoded, `seed ${seed}`).toEqual(canonical(status));
      expect(Array.from(gameStatusCodec.encode(decoded)), `seed ${seed}`).toEqual(
        Array.from(bytes),
      );
    }
  });

  test("?s= の値 (base64url) で往復し、書き込みは常に現行の形式", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const status = randomStatus(seed);
      const raw = encodeStatus(status);
      expect(raw).toMatch(BASE64URL);
      expect(Uint8Array.fromBase64(raw, { alphabet: "base64url" })[0]).toBe(FORMAT_VERSION);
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
    expect(tags).toEqual([1, 2, 3, 10, 11, 12, 13, 20, 21, 22, 23]);
  });

  test("画面の registry と codec の registry は、tag を持つプラグインの並びが同じ", () => {
    const stateful = (list: readonly { id: string; tag?: number }[]) =>
      list.flatMap((p) => (p.tag === undefined ? [] : [[p.id, p.tag]]));
    expect(stateful(plugins)).toEqual(stateful(codecPlugins));
  });
});
