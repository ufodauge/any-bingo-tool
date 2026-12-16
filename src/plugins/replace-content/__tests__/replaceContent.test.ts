import type { Tile } from "@any-bingo/contract/topology/topology.ts";
import { SplitMix64 } from "@any-bingo/contract/util/random.ts";
import { describe, expect, test } from "vite-plus/test";

import { codecPlugins, gameStatusCodec } from "#/app/codecRegistry.ts";
import type { TileAppearance, TileContext } from "#/core/plugin/definePlugin.ts";
import { createDefaultGameStatus } from "#/core/state/status.ts";
import { resetSections } from "#/core/state/transitions.ts";
import { decorateConceal } from "#/plugins/conceal/decorate.ts";
import { decorateReplaceContent } from "#/plugins/replace-content/decorate.ts";
import { REPLACE_CONTENT_VALUE_MAX, replaceContentDef } from "#/plugins/replace-content/def.ts";
import { matchingIcons, pickRandomReplacement } from "#/plugins/replace-content/filter.ts";

const spec = replaceContentDef.state!;
const tag = replaceContentDef.tag!;
const tile = (key: number): Tile => ({ key, x: key, y: 0, width: 1, height: 1 });
const ctx = (boardIndex: number, key: number): TileContext => ({
  boardIndex,
  tile: tile(key),
  tileIndex: key,
  palette: [],
  iconUrls: ["/a", "/b"],
  get: () => undefined as never,
});
const base: TileAppearance = { background: "var(--color-raised)", content: { kind: "icon" } };

describe("decorateReplaceContent", () => {
  const rows = [[0, 2, 1, 9], [1]];

  test("値 n は iconUrls[n - 1] を中身の url にする。背景は触らない", () => {
    const out = decorateReplaceContent(base, ctx(0, 1), rows);
    expect(out.content).toEqual({ kind: "icon", url: "/b" });
    expect(out.background).toBe(base.background);
    expect(decorateReplaceContent(base, ctx(1, 0), rows).content).toEqual({
      kind: "icon",
      url: "/a",
    });
  });

  test("差し替えなし (0)・行やキーが無い・アイコンの範囲外は抽選結果のまま", () => {
    expect(decorateReplaceContent(base, ctx(0, 0), rows)).toBe(base);
    expect(decorateReplaceContent(base, ctx(0, 8), rows)).toBe(base);
    expect(decorateReplaceContent(base, ctx(5, 0), rows)).toBe(base);
    expect(decorateReplaceContent(base, ctx(0, 3), rows)).toBe(base);
  });

  test("伏せた見た目は差し替えても伏せたまま", () => {
    const concealed: TileAppearance = { ...base, content: { kind: "concealed", label: "7" } };
    expect(decorateReplaceContent(concealed, ctx(0, 1), rows)).toBe(concealed);
  });

  test("差し替えたあとに伏せると、伏せた見た目になる", () => {
    const replaced = decorateReplaceContent(base, ctx(0, 1), rows);
    const out = decorateConceal(replaced, { ...ctx(0, 1), get: () => [] as never }, 0b1);
    expect(out.content).toEqual({ kind: "concealed", label: "1" });
  });
});

describe("中身の差し替えの状態", () => {
  test("tag は 23、scope は round", () => {
    expect(tag).toBe(23);
    expect(spec.scope).toBe("round");
  });

  test("codec の往復 (ランダムな状態を URL の全体で)", () => {
    const rng = new SplitMix64(23);
    for (let n = 0; n < 200; n++) {
      const size = rng.nextInt(3, 10);
      const boardCount = rng.nextInt(1, 3) as 1 | 2;
      const rate = [0.05, 0.3, 1][rng.nextInt(0, 3)]!;
      const rows = Array.from({ length: rng.nextInt(1, boardCount + 1) }, () =>
        Array.from({ length: size * size }, () =>
          rng.next() < rate ? rng.nextInt(1, REPLACE_CONTENT_VALUE_MAX + 1) : 0,
        ),
      );
      while (rows.length > 0 && rows.at(-1)!.every((v) => v === 0)) rows.pop();
      const status = createDefaultGameStatus(1);
      status.core.boardSize = size;
      status.core.boardCount = boardCount;
      if (rows.length > 0) status.sections[tag] = rows;
      const decoded = gameStatusCodec.decode(gameStatusCodec.encode(status));
      expect(decoded.sections[tag], `case ${n}`).toEqual(status.sections[tag]);
    }
  });

  test("上限を超える値は書き込みで throw する", () => {
    const status = createDefaultGameStatus(1);
    status.core.boardSize = 3;
    status.sections[tag] = [[0, REPLACE_CONTENT_VALUE_MAX + 1, 5, 0, 0, 0, 0, 0, 0]];
    expect(() => gameStatusCodec.encode(status)).toThrow();
  });
});

describe("中身を抽選し直したときの差し替え", () => {
  const filled = () => {
    const status = createDefaultGameStatus(1);
    status.sections[tag] = [[1, 0, 2]];
    return status;
  };

  test("シード変更で消え、塗りを残す設定では残る", () => {
    const event = { kind: "reseed", layoutSeedDependent: false } as const;
    expect(resetSections(filled(), event, codecPlugins).sections[tag]).toEqual([]);
    const keep = filled();
    keep.core.keepRoundOnReseed = true;
    expect(resetSections(keep, event, codecPlugins).sections[tag]).toEqual([[1, 0, 2]]);
  });

  test("盤サイズ・レイアウトの変更では消える", () => {
    expect(resetSections(filled(), { kind: "layout" }, codecPlugins).sections[tag]).toEqual([]);
  });
});

describe("matchingIcons", () => {
  const items = [
    { id: "a", url: "/a", label: "Cat" },
    { id: "dog", url: "/d" },
    { id: "c", url: "/c", label: "Cattle" },
  ];

  test("ラベル (無ければ id) に含むものを、リソースの番号つきで残す", () => {
    expect(matchingIcons(items, "cat").map(({ index }) => index)).toEqual([0, 2]);
    expect(matchingIcons(items, "DO").map(({ index }) => index)).toEqual([1]);
  });

  test("空の入力は全て残す。前後の空白は無視する", () => {
    expect(matchingIcons(items, "")).toHaveLength(3);
    expect(matchingIcons(items, "  cattle ").map(({ index }) => index)).toEqual([2]);
  });
});

describe("pickRandomReplacement", () => {
  const matches = [{ index: 0 }, { index: 1 }, { index: 2 }];

  test("現在の差し替え以外に候補があるときは、現在のものを選ばない", () => {
    expect(pickRandomReplacement(matches, 2, () => 0)).toBe(1);
    expect(pickRandomReplacement(matches, 2, () => 0.5)).toBe(3);
    expect(pickRandomReplacement(matches, 2, () => 0.99)).toBe(3);
  });

  test("候補が現在のものだけなら、その値を返す", () => {
    expect(pickRandomReplacement([{ index: 1 }], 2, () => 0)).toBe(2);
  });

  test("候補が無ければ undefined を返す", () => {
    expect(pickRandomReplacement([], 0, () => 0)).toBeUndefined();
  });

  test("未設定のときは、絞り込まれた候補全てから選ぶ", () => {
    expect(pickRandomReplacement(matches, 0, () => 0)).toBe(1);
    expect(pickRandomReplacement(matches, 0, () => 0.99)).toBe(3);
  });

  test("選ぶ値は候補の番号に 1 を足したものになる", () => {
    expect(pickRandomReplacement([{ index: 4 }, { index: 7 }], 0, () => 0.6)).toBe(8);
  });
});
