import { list, uint } from "@any-bingo/contract/codec/codec.ts";
import { definePlugin, erasePlugin, provide } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  COUNTER_TAG,
  GRID_LAYOUT_ID,
  GRID_LAYOUT_TAG,
  counterPort,
  counterProvider,
  layoutPlugin,
} from "#/__tests__/support.ts";
import { unwrapErr, unwrapOk } from "#/__tests__/unwrap.ts";
import { createRegistry, type RegistryProblem } from "#/registry.ts";

const grid = layoutPlugin(GRID_LAYOUT_ID, GRID_LAYOUT_TAG);
const counter = erasePlugin(counterProvider);

const plain = (id: string, tag?: number) =>
  erasePlugin(definePlugin({ id, tag, label: id, icon: "hash" }));

const problemsOf = (plugins: Parameters<typeof createRegistry>[0]["plugins"]) =>
  unwrapErr(createRegistry({ plugins, defaultLayoutId: GRID_LAYOUT_ID })).problems;

describe("登録の検証", () => {
  test("正しい一覧は id と tag から引ける登録簿になる", () => {
    const registry = unwrapOk(
      createRegistry({ plugins: [grid, counter], defaultLayoutId: GRID_LAYOUT_ID }),
    );
    expect(registry.pluginById("counter")).toBe(counter);
    expect(registry.pluginByTag(COUNTER_TAG)).toBe(counter);
    expect(registry.defaultLayout).toBe(grid);
  });

  test("id の重複を、例外ではなく種類の付いた失敗で返す", () => {
    expect(problemsOf([grid, plain("a"), plain("a")])).toEqual([{ kind: "duplicate-id", id: "a" }]);
  });

  test("tag の重複を、持ち主の id と一緒に返す", () => {
    expect(problemsOf([grid, plain("a", 30), plain("b", 30)])).toEqual([
      { kind: "duplicate-tag", tag: 30, ids: ["a", "b"] },
    ]);
  });

  test("tag が範囲の外なら失敗する", () => {
    const problems = problemsOf([grid, plain("a", 0), plain("b", 128)]);
    expect(problems).toEqual<RegistryProblem[]>([
      { kind: "tag-out-of-range", id: "a", tag: 0 },
      { kind: "tag-out-of-range", id: "b", tag: 128 },
    ]);
  });

  test("状態を持つのに tag が無いプラグインは失敗する", () => {
    const stateful = erasePlugin(
      definePlugin<{ readonly state: number }>({
        id: "stateful",
        label: "stateful",
        icon: "hash",
        state: { codec: uint({ max: 9 }), lifetime: "round", empty: () => 0 },
      }),
    );
    expect(problemsOf([grid, stateful])).toEqual([{ kind: "tag-required", id: "stateful" }]);
  });

  test("同じプラグインの中で道具の id が重なると失敗する", () => {
    const tool = { id: "t", label: "t", icon: "hash" as const, listensTo: ["tile" as const] };
    const tooled = erasePlugin(
      definePlugin({ id: "tooled", label: "tooled", icon: "hash", tools: [tool, tool] }),
    );
    expect(problemsOf([grid, tooled])).toEqual([
      { kind: "duplicate-tool-id", id: "tooled", toolId: "t" },
    ]);
  });

  test("別のプラグインなら、道具の id が同じでもよい", () => {
    const tool = { id: "t", label: "t", icon: "hash" as const, listensTo: ["tile" as const] };
    const make = (id: string) =>
      erasePlugin(definePlugin({ id, label: id, icon: "hash", tools: [tool] }));
    expect(
      createRegistry({ plugins: [grid, make("a"), make("b")], defaultLayoutId: GRID_LAYOUT_ID }).ok,
    ).toBe(true);
  });

  test("ポートの提供者が 2 つ出たら失敗する", () => {
    const rival = erasePlugin(
      definePlugin<{ readonly state: number; readonly ports: readonly [typeof counterPort] }>({
        id: "rival",
        tag: 21,
        label: "rival",
        icon: "hash",
        state: { codec: uint({ max: 999 }), lifetime: "round", empty: () => 0 },
        provides: [provide({ port: counterPort, query: (s) => s, apply: (s) => s })],
      }),
    );
    expect(problemsOf([grid, counter, rival])).toEqual([
      { kind: "duplicate-port-provider", port: "counter", ids: ["counter", "rival"] },
    ]);
  });

  test("マスを動かす機能が 2 つ出たら失敗する", () => {
    const mover = (id: string, tag: number) =>
      erasePlugin(
        definePlugin<{ readonly state: number[] }>({
          id,
          tag,
          label: id,
          icon: "move",
          state: {
            codec: list(uint({ max: 99 }), { max: 9 }),
            lifetime: "persistent",
            empty: () => [],
          },
          tileMove: { keptTags: (kept) => kept },
        }),
      );
    expect(problemsOf([grid, mover("a", 40), mover("b", 41)])).toEqual([
      { kind: "duplicate-tile-mover", ids: ["a", "b"] },
    ]);
  });

  test("配置の枠なのに layout が無いプラグインは失敗する", () => {
    const hollow = erasePlugin(
      definePlugin({ id: "hollow", tag: 40, label: "hollow", icon: "hash", slot: "layout" }),
    );
    expect(problemsOf([grid, hollow])).toEqual([
      { kind: "layout-slot-without-layout", id: "hollow" },
    ]);
  });

  test("既定の配置の id が配置のプラグインでなければ失敗する", () => {
    const failure = unwrapErr(
      createRegistry({ plugins: [grid, counter], defaultLayoutId: "counter" }),
    );
    expect(failure.problems).toEqual([{ kind: "unknown-default-layout", id: "counter" }]);
  });
});
