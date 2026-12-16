import { definePlugin, erasePlugin, type PluginDefinition } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  GRID_LAYOUT_ID,
  GRID_LAYOUT_TAG,
  counterPort,
  counterProvider,
  layoutPlugin,
  scopeOf,
} from "#/__tests__/support.ts";

const idsOf = (scope: ReturnType<typeof scopeOf>) =>
  scope.resolution.active.plugins.map(({ id }) => id);

const availabilityOf = (scope: ReturnType<typeof scopeOf>, id: string) =>
  scope.resolution.availability.get(id);

type ConsumerShape = { readonly ports: readonly [typeof counterPort] };

const consumer = (id: string, overrides: Partial<PluginDefinition<ConsumerShape>> = {}) =>
  erasePlugin(
    definePlugin<ConsumerShape>({
      id,
      label: id,
      icon: "hash",
      consumes: [counterPort],
      ...overrides,
    }),
  );

const wideLayout = layoutPlugin("layout-wide", 2);
const ruleA = erasePlugin(
  definePlugin({ id: "rule-a", tag: 50, label: "a", icon: "crown", slot: "rule" }),
);
const ruleB = erasePlugin(
  definePlugin({ id: "rule-b", tag: 51, label: "b", icon: "crown", slot: "rule" }),
);
const optional = erasePlugin(definePlugin({ id: "optional", label: "o", icon: "hash" }));
const defaultOn = erasePlugin(
  definePlugin({ id: "default-on", label: "d", icon: "hash", enabledByDefault: true }),
);

describe("有効なプラグインの決定", () => {
  test("既定でオンのものは有効で、そうでないものは利用者が上書きでオンにするまで off", () => {
    const base = scopeOf({ plugins: [defaultOn, optional] });
    expect(idsOf(base)).toEqual([GRID_LAYOUT_ID, "default-on"]);
    expect(availabilityOf(base, "optional")).toEqual({ kind: "off" });
    const overridden = scopeOf({
      plugins: [defaultOn, optional],
      selection: { overrides: { optional: true, "default-on": false } },
    });
    expect(idsOf(overridden)).toEqual([GRID_LAYOUT_ID, "optional"]);
    expect(availabilityOf(overridden, "default-on")).toEqual({ kind: "off" });
  });

  test("配置は選ばれた 1 つだけが有効で locked になり、他の配置は off", () => {
    const scope = scopeOf({
      plugins: [],
      layouts: [layoutPlugin(GRID_LAYOUT_ID, GRID_LAYOUT_TAG), wideLayout],
      selection: { layoutTag: 2 },
    });
    expect(idsOf(scope)).toEqual(["layout-wide"]);
    expect(availabilityOf(scope, "layout-wide")).toEqual({ kind: "locked" });
    expect(availabilityOf(scope, GRID_LAYOUT_ID)).toEqual({ kind: "off" });
    expect(scope.resolution.slots.layoutId).toBe("layout-wide");
  });

  test("選ばれた tag の配置が無ければ、登録で指定した既定の配置になる", () => {
    const scope = scopeOf({
      plugins: [],
      layouts: [layoutPlugin(GRID_LAYOUT_ID, GRID_LAYOUT_TAG), wideLayout],
      selection: { layoutTag: 99 },
    });
    expect(idsOf(scope)).toEqual([GRID_LAYOUT_ID]);
    expect(availabilityOf(scope, GRID_LAYOUT_ID)).toEqual({ kind: "locked" });
  });

  test("ルールは選ばれた 1 つだけが候補になり、選ばれなければ有効にならない", () => {
    const chosen = scopeOf({ plugins: [ruleA, ruleB], selection: { ruleId: "rule-b" } });
    expect(idsOf(chosen)).toEqual([GRID_LAYOUT_ID, "rule-b"]);
    expect(availabilityOf(chosen, "rule-b")).toEqual({ kind: "on" });
    expect(availabilityOf(chosen, "rule-a")).toEqual({ kind: "off" });
    expect(idsOf(scopeOf({ plugins: [ruleA, ruleB] }))).toEqual([GRID_LAYOUT_ID]);
  });

  test("提供者のいないポートを使うものは、ポートの id を理由に blocked になる", () => {
    const scope = scopeOf({
      plugins: [consumer("needs-counter", { enabledByDefault: true })],
    });
    expect(idsOf(scope)).toEqual([GRID_LAYOUT_ID]);
    expect(availabilityOf(scope, "needs-counter")).toEqual({
      kind: "blocked",
      reason: { kind: "missing-port", port: "counter" },
    });
  });

  test("提供者が有効なら、使う側も有効になる", () => {
    const scope = scopeOf({
      plugins: [
        erasePlugin(counterProvider),
        consumer("needs-counter", { enabledByDefault: true }),
      ],
    });
    expect(idsOf(scope)).toEqual([GRID_LAYOUT_ID, "counter", "needs-counter"]);
  });

  test("提供者が blocked や off になると、使う側も連鎖して blocked になる", () => {
    const offProvider = scopeOf({
      plugins: [
        erasePlugin(counterProvider),
        consumer("needs-counter", { enabledByDefault: true }),
      ],
      selection: { overrides: { counter: false } },
    });
    expect(availabilityOf(offProvider, "needs-counter")).toEqual({
      kind: "blocked",
      reason: { kind: "missing-port", port: "counter" },
    });
    const chained = scopeOf({
      plugins: [
        erasePlugin(counterProvider),
        consumer("middle", {
          enabledByDefault: true,
          conditions: [{ kind: "board-count", equals: 2 }],
        }),
        consumer("last", { enabledByDefault: true }),
      ],
    });
    expect(availabilityOf(chained, "middle")).toEqual({
      kind: "blocked",
      reason: { kind: "unmet-conditions", conditions: [{ kind: "board-count", equals: 2 }] },
    });
    expect(availabilityOf(chained, "last")).toEqual({ kind: "on" });
  });

  test("条件を満たさないものは、満たしていない条件の一覧を理由に blocked になる", () => {
    const needsTwo = erasePlugin(
      definePlugin({
        id: "needs-two",
        label: "n",
        icon: "hash",
        enabledByDefault: true,
        conditions: [
          { kind: "board-count", equals: 2 },
          { kind: "board-size", oneOf: [3, 5] },
          { kind: "team-count", equals: 3 },
        ],
      }),
    );
    const scope = scopeOf({ plugins: [needsTwo], size: 3 });
    expect(idsOf(scope)).toEqual([GRID_LAYOUT_ID]);
    expect(availabilityOf(scope, "needs-two")).toEqual({
      kind: "blocked",
      reason: {
        kind: "unmet-conditions",
        conditions: [
          { kind: "board-count", equals: 2 },
          { kind: "team-count", equals: 3 },
        ],
      },
    });
  });

  test("選ばれたルールも、条件を満たさなければ blocked になる", () => {
    const strict = erasePlugin(
      definePlugin({
        id: "strict",
        tag: 52,
        label: "s",
        icon: "crown",
        slot: "rule",
        conditions: [{ kind: "board-count", equals: 2 }],
      }),
    );
    const scope = scopeOf({ plugins: [strict], selection: { ruleId: "strict" } });
    expect(availabilityOf(scope, "strict")?.kind).toBe("blocked");
    expect(scope.resolution.slots.ruleId).toBe("strict");
  });
});
