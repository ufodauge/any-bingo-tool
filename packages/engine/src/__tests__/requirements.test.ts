import { definePlugin, erasePlugin, type PluginDefinition } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { counterPort, counterProvider, scopeOf } from "#/__tests__/support.ts";
import { dependentsOf, isFixable, isMet, requirementsOf } from "#/requirements.ts";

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

const plain = (id: string, overrides: Partial<PluginDefinition> = {}) =>
  erasePlugin(definePlugin({ id, label: id, icon: "hash", ...overrides }));

const provider = erasePlugin({ ...counterProvider, enabledByDefault: undefined });

const requirementOf = (
  target: string,
  plugins: ReturnType<typeof consumer>[],
  overrides: Record<string, boolean> = {},
) => {
  const scope = scopeOf({ plugins, selection: { overrides } });
  const { registered, active } = scope.resolution;
  const plugin = active.pluginById(target) ?? registered.find(({ id }) => id === target)!;
  return {
    scope,
    requirement: requirementsOf(
      registered,
      active,
      { boards: scope.snapshot.boards, teams: scope.snapshot.teams },
      plugin,
    ),
  };
};

describe("必要なものを導く", () => {
  test("前提のないプラグインは、何も要らない", () => {
    const { requirement } = requirementOf("plain", [plain("plain")]);
    expect(isMet(requirement)).toBe(true);
  });

  test("提供者が無効なら、提供者のプラグインを有効にする必要がある", () => {
    const { requirement } = requirementOf("needs", [provider, consumer("needs")]);
    expect(requirement.plugins.map(({ id }) => id)).toEqual(["counter"]);
    expect(isFixable(requirement)).toBe(true);
  });

  test("提供者が有効なら、要らない", () => {
    const { requirement } = requirementOf("needs", [
      { ...provider, enabledByDefault: true },
      consumer("needs"),
    ]);
    expect(isMet(requirement)).toBe(true);
  });

  test("提供者が登録に無いときは、直せないポートとして返す", () => {
    const { requirement } = requirementOf("needs", [consumer("needs")]);
    expect(requirement.missingPorts).toEqual(["counter"]);
    expect(isFixable(requirement)).toBe(false);
  });

  test("条件が合わないときは、条件と直し方を返す", () => {
    const { requirement } = requirementOf("two", [
      plain("two", { conditions: [{ kind: "board-count", equals: 2 }] }),
    ]);
    expect(requirement.fixes).toEqual([
      {
        condition: { kind: "board-count", equals: 2 },
        remedy: { kind: "set-board-count", count: 2 },
      },
    ]);
  });

  test("提供者の条件の直し方も一緒に返し、同じ直し方は 1 つにまとめる", () => {
    const gated = erasePlugin({
      ...counterProvider,
      enabledByDefault: undefined,
      conditions: [{ kind: "board-count", equals: 2 }],
    });
    const { requirement } = requirementOf("needs", [
      gated,
      consumer("needs", { conditions: [{ kind: "board-count", equals: 2 }] }),
    ]);
    expect(requirement.plugins.map(({ id }) => id)).toEqual(["counter"]);
    expect(requirement.fixes).toHaveLength(1);
  });
});

describe("一緒に使えなくなるプラグイン", () => {
  const dependentsAfterRemoving = (id: string, plugins: ReturnType<typeof consumer>[]) => {
    const { active } = scopeOf({ plugins }).resolution;
    return dependentsOf(active, active.pluginById(id)!).map((plugin) => plugin.id);
  };

  test("提供者を切ると、そのポートを使う有効なプラグインが一緒に使えなくなる", () => {
    const plugins = [
      { ...provider, enabledByDefault: true as const },
      consumer("a", { enabledByDefault: true }),
      consumer("b", { enabledByDefault: true }),
      plain("plain", { enabledByDefault: true }),
    ];
    expect(dependentsAfterRemoving("counter", plugins)).toEqual(["a", "b"]);
  });

  test("使う側を切っても、他には影響しない", () => {
    const plugins = [
      { ...provider, enabledByDefault: true as const },
      consumer("a", { enabledByDefault: true }),
    ];
    expect(dependentsAfterRemoving("a", plugins)).toEqual([]);
  });
});
