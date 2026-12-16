import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import { describe, expect, test } from "vite-plus/test";

import { scopeOf } from "#/__tests__/support.ts";
import { collectTools, primaryTool, resolveTool, selectedToolIdOf } from "#/tools.ts";

const tool = (id: string, extra: object = {}) => ({
  id,
  label: id,
  icon: "hash" as const,
  listensTo: ["tile" as const],
  ...extra,
});

const withTools = (id: string, tools: ReturnType<typeof tool>[], extra: object = {}) =>
  erasePlugin(
    definePlugin({ id, label: id, icon: "hash", enabledByDefault: true, tools, ...extra }),
  );

describe("道具の一覧", () => {
  test("道具の id は、プラグインの id と道具の id をつないだもの", () => {
    const scope = scopeOf({ plugins: [withTools("fill", [tool("paint"), tool("cycle")])] });
    expect(collectTools(scope.resolution).map(({ id }) => id)).toEqual([
      "fill.paint",
      "fill.cycle",
    ]);
  });

  test("無効なプラグインの道具は出ない", () => {
    const off = erasePlugin(
      definePlugin({ id: "off", label: "o", icon: "hash", tools: [tool("t")] }),
    );
    expect(collectTools(scopeOf({ plugins: [off] }).resolution)).toEqual([]);
  });

  test("onlyWhenOwnSlotActive の道具は、そのプラグインが選ばれた配置・ルールのときだけ出る", () => {
    const rule = (id: string, tag: number) =>
      withTools(id, [tool("only", { onlyWhenOwnSlotActive: true }), tool("always")], {
        slot: "rule",
        tag,
        enabledByDefault: undefined,
      });
    const scope = scopeOf({
      plugins: [rule("rule-a", 50), rule("rule-b", 51)],
      selection: { ruleId: "rule-b" },
    });
    expect(collectTools(scope.resolution).map(({ id }) => id)).toEqual([
      "rule-b.only",
      "rule-b.always",
    ]);
  });

  test("選ばれた id の道具を解決し、無ければ主の道具になる", () => {
    const scope = scopeOf({
      plugins: [withTools("fill", [tool("paint"), tool("cycle", { primary: true })])],
    });
    const tools = collectTools(scope.resolution);
    expect(primaryTool(tools)?.id).toBe("fill.cycle");
    expect(resolveTool(tools, "fill.paint")?.id).toBe("fill.paint");
    expect(resolveTool(tools, "gone.tool")?.id).toBe("fill.cycle");
    expect(resolveTool(tools, undefined)?.id).toBe("fill.cycle");
  });

  test("主の道具が無ければ、解決の結果も無い", () => {
    const scope = scopeOf({ plugins: [withTools("fill", [tool("paint")])] });
    expect(resolveTool(collectTools(scope.resolution), undefined)).toBeUndefined();
  });
});

describe("ルールの道具が既定になる", () => {
  const ruleWithDefault = (id: string, tag: number) =>
    withTools(
      id,
      [tool("place", { onlyWhenOwnSlotActive: true, defaultWhenOwnSlotActive: true })],
      { slot: "rule", tag, enabledByDefault: undefined },
    );
  const fill = withTools("fill", [tool("paint"), tool("cycle", { primary: true })]);

  test("そのルールが選ばれている間は、主の道具より先に既定になる", () => {
    const scope = scopeOf({
      plugins: [fill, ruleWithDefault("rule-a", 50)],
      selection: { ruleId: "rule-a" },
    });
    const tools = collectTools(scope.resolution);
    expect(primaryTool(tools)?.id).toBe("rule-a.place");
    expect(resolveTool(tools, undefined)?.id).toBe("rule-a.place");
  });

  test("利用者がほかの道具を選んでいれば、そちらを優先する", () => {
    const scope = scopeOf({
      plugins: [fill, ruleWithDefault("rule-a", 50)],
      selection: { ruleId: "rule-a" },
    });
    expect(resolveTool(collectTools(scope.resolution), "fill.paint")?.id).toBe("fill.paint");
  });

  test("ルールが選ばれていなければ、既定にならない", () => {
    const scope = scopeOf({ plugins: [fill, ruleWithDefault("rule-a", 50)] });
    expect(primaryTool(collectTools(scope.resolution))?.id).toBe("fill.cycle");
  });

  test("別のルールが選ばれているとき、利用者の選択は無かったことになる", () => {
    const selection = { ruleId: "rule-a", toolId: "fill.paint" };
    expect(selectedToolIdOf(selection, "rule-a")).toBe("fill.paint");
    expect(selectedToolIdOf(selection, "rule-b")).toBeUndefined();
    expect(selectedToolIdOf(selection, undefined)).toBeUndefined();
    expect(selectedToolIdOf(undefined, undefined)).toBeUndefined();
  });
});
