import { uint } from "@any-bingo/contract/codec/codec.ts";
import { keyedRowsState, type KeyedRows } from "@any-bingo/contract/keyed.ts";
import { definePlugin, erasePlugin, type AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import type { Lifetime } from "@any-bingo/contract/state.ts";
import { describe, expect, test } from "vite-plus/test";

import { createDefaultGameStatus, removePaletteColor } from "#/status.ts";
import { resetSections, type ResetEvent } from "#/transitions.ts";

const lifetimes: Lifetime[] = ["round", "tiles", "lattice", "persistent"];

const plugins: AnyPluginDefinition[] = lifetimes.map((lifetime, i) =>
  erasePlugin(
    definePlugin<{ readonly state: KeyedRows }>({
      id: `life-${lifetime}`,
      tag: 20 + i,
      label: lifetime,
      icon: "hash",
      state: keyedRowsState({ keySpace: "tile", lifetime, valueMax: 8, holdsPaletteNumbers: true }),
    }),
  ),
);

const filled = () =>
  Object.fromEntries(
    plugins.map(({ tag }) => [
      tag!,
      [
        [1, 2],
        [3, 4],
      ],
    ]),
  );

type Outcome = "all" | "board" | "keep";

const outcomesOf = (event: ResetEvent): Record<Lifetime, Outcome> => {
  const after = resetSections(filled(), event, plugins);
  const outcomeOf = (tag: number): Outcome => {
    const rows = after[tag] as number[][];
    if (rows.length === 0 || rows.every((row) => row.every((v) => v === 0))) return "all";
    if (rows[0]!.every((v) => v === 0) || rows[1]?.every((v) => v === 0)) return "board";
    return "keep";
  };
  return Object.fromEntries(lifetimes.map((l, i) => [l, outcomeOf(20 + i)])) as Record<
    Lifetime,
    Outcome
  >;
};

const reseed = (extra: Partial<Extract<ResetEvent, { kind: "reseed" }>>): ResetEvent => ({
  kind: "reseed",
  scope: { kind: "all" },
  layoutSeedDependent: false,
  keepRoundOnReseed: false,
  ...extra,
});

describe("引き直しによるリセット", () => {
  test("配置が種に依存しないとき、round だけ消える", () => {
    expect(outcomesOf(reseed({}))).toEqual({
      round: "all",
      tiles: "keep",
      lattice: "keep",
      persistent: "keep",
    });
  });

  test("配置が種に依存するとき、tiles も消える", () => {
    expect(outcomesOf(reseed({ layoutSeedDependent: true }))).toEqual({
      round: "all",
      tiles: "all",
      lattice: "keep",
      persistent: "keep",
    });
  });

  test("keepRoundOnReseed なら round は残る", () => {
    expect(outcomesOf(reseed({ keepRoundOnReseed: true, layoutSeedDependent: true }))).toEqual({
      round: "keep",
      tiles: "all",
      lattice: "keep",
      persistent: "keep",
    });
  });

  test("盤面を指定した引き直しは、その盤面の行だけ消す", () => {
    expect(
      outcomesOf(reseed({ scope: { kind: "board", index: 1 }, layoutSeedDependent: true })),
    ).toEqual({ round: "board", tiles: "board", lattice: "keep", persistent: "keep" });
  });
});

describe("配置の変更によるリセット", () => {
  test("persistent 以外のすべてが消える", () => {
    expect(outcomesOf({ kind: "layout-change" })).toEqual({
      round: "all",
      tiles: "all",
      lattice: "all",
      persistent: "keep",
    });
  });

  test("reset を持たない状態は、empty に戻る", () => {
    const plain = erasePlugin(
      definePlugin<{ readonly state: number }>({
        id: "plain",
        tag: 30,
        label: "p",
        icon: "hash",
        state: { codec: uint({ max: 9 }), lifetime: "round", empty: () => 0 },
      }),
    );
    expect(resetSections({ 30: 5 }, { kind: "layout-change" }, [plain])).toEqual({ 30: 0 });
  });
});

describe("パレットの色を消したときの詰め直し", () => {
  test("消した色の番号は 0 に、後ろの色の番号は 1 つ前に詰め、色と持ち主も一緒に消える", () => {
    const status = createDefaultGameStatus(1);
    status.sections[20] = [[1, 2, 3]];
    const next = removePaletteColor(status, 1, plugins);
    expect(next.sections[20]).toEqual([[1, 0, 2]]);
    expect(next.core.palette.map(({ owner }) => owner)).toEqual([1, 0]);
    expect(next.core.palette).toHaveLength(2);
  });

  test("元の状態は書き換えない", () => {
    const status = createDefaultGameStatus(1);
    status.sections[20] = [[1, 2, 3]];
    removePaletteColor(status, 0, plugins);
    expect(status.core.palette).toHaveLength(3);
    expect(status.sections[20]).toEqual([[1, 2, 3]]);
  });
});
