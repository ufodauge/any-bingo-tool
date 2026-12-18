import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import { scopeOf } from "#/__tests__/support.ts";
import { collectTools } from "#/tools.ts";
import {
  boardHeaderViews,
  cellMenuViews,
  guideViews,
  handoutViews,
  promptViews,
  featureSettingsViews,
  slotSettingsViews,
  teamColumnViews,
  toolOptionViews,
} from "#/views.ts";

type Intent = { readonly kind: "go" };
const GO: Intent = { kind: "go" };

const button = (label: string): ViewNode<Intent> => ({
  kind: "button",
  icon: "check",
  label,
  intent: GO,
});

const viewer = (id: string, empty = false) =>
  erasePlugin(
    definePlugin<{ readonly intent: Intent }>({
      id,
      label: id,
      icon: "hash",
      enabledByDefault: true,
      views: {
        boardHeader: (_ctx, boardIndex) => (empty ? [] : [button(`${id}-header-${boardIndex}`)]),
        teamColumn: (_ctx, teamIndex) => [button(`${id}-team-${teamIndex}`)],
        guide: () => [button(`${id}-guide`)],
        cellMenu: (_ctx, at) => ({
          label: id,
          icon: "hash",
          children: empty ? [] : [button(`${id}-cell-${at.tileIndex}`)],
        }),
        settings: () => [button(`${id}-settings`)],
        prompt: () => ({
          kind: "pick-tile",
          label: id,
          boardIndex: 0,
          candidates: [1, 2],
          intent: GO,
        }),
      },
      tools: [
        {
          id: "tool",
          label: "t",
          icon: "hash",
          listensTo: ["tile"],
          options: () => [button(`${id}-option`)],
        },
      ],
    }),
  );

const scope = scopeOf({ plugins: [viewer("a"), viewer("b", true)] });
const labelsOf = (views: readonly { value: readonly ViewNode<unknown>[] }[]) =>
  views.map(({ value }) => value.map((node) => ("label" in node ? node.label : "")));

describe("画面の語彙の収集", () => {
  test("盤面の見出しを、プラグインの id を添えて集め、空のものは省く", () => {
    const views = boardHeaderViews(scope, 1);
    expect(views.map(({ pluginId }) => pluginId)).toEqual(["a"]);
    expect(labelsOf(views)).toEqual([["a-header-1"]]);
  });

  test("チームの欄は、有効なプラグインの順に集める", () => {
    expect(teamColumnViews(scope, 2).map(({ pluginId }) => pluginId)).toEqual(["a", "b"]);
  });

  test("マスのメニューは、子の無い区画を省く", () => {
    const at = { boardIndex: 0, tile: { key: 4, x: 1, y: 1, width: 1, height: 1 }, tileIndex: 4 };
    expect(
      cellMenuViews(scope, at).map(({ pluginId, value }) => [pluginId, value.children.length]),
    ).toEqual([["a", 1]]);
  });

  test("設定は、スロットを持たない機能ごとに取り出し、スロットを持つものは含めない", () => {
    const rule = erasePlugin(
      definePlugin<{ readonly intent: Intent }>({
        id: "rule-a",
        tag: 50,
        label: "rule-a",
        icon: "hash",
        slot: "rule",
        views: { settings: () => [button("rule-a-settings")] },
      }),
    );
    const feature = viewer("a");
    const withRule = scopeOf({ plugins: [feature, rule], selection: { ruleId: "rule-a" } });

    expect(labelsOf([{ value: featureSettingsViews(withRule, feature)! }])).toEqual([
      ["a-settings"],
    ]);
    expect(featureSettingsViews(withRule, rule)).toBeUndefined();
    expect(slotSettingsViews(withRule, "rule").map(({ pluginId }) => pluginId)).toEqual(["rule-a"]);
    expect(slotSettingsViews(withRule, "layout")).toEqual([]);
  });

  test("道具のオプションとプロンプトを集める", () => {
    const entry = collectTools(scope.resolution).find(({ id }) => id === "b.tool")!;
    expect(toolOptionViews(scope, entry)).toEqual([button("b-option")]);
    expect(promptViews(scope).map(({ pluginId }) => pluginId)).toEqual(["a", "b"]);
  });

  test("段の帯は、選ばれたルールのものだけ集める", () => {
    const rule = (id: string, tag: number) =>
      erasePlugin(
        definePlugin<{ readonly intent: Intent }>({
          id,
          tag,
          label: id,
          icon: "hash",
          slot: "rule",
          views: { guide: () => [button(`${id}-guide`)] },
        }),
      );
    const withRules = scopeOf({
      plugins: [viewer("a"), rule("rule-a", 50), rule("rule-b", 51)],
      selection: { ruleId: "rule-b" },
    });
    expect(labelsOf(guideViews(withRules))).toEqual([["rule-b-guide"]]);
    expect(guideViews(scope)).toEqual([]);
  });

  test("ハンドアウトは、選ばれたルールのものだけ集める", () => {
    const rule = (id: string, tag: number) =>
      erasePlugin(
        definePlugin({
          id,
          tag,
          label: id,
          icon: "hash",
          slot: "rule",
          views: { handout: () => [{ kind: "heading", level: 1, text: `${id}-handout` }] },
        }),
      );
    const withRules = scopeOf({
      plugins: [rule("rule-a", 50), rule("rule-b", 51)],
      selection: { ruleId: "rule-b" },
    });
    expect(handoutViews(withRules).map(({ pluginId, value }) => [pluginId, value])).toEqual([
      ["rule-b", [{ kind: "heading", level: 1, text: "rule-b-handout" }]],
    ]);
    expect(handoutViews(scope)).toEqual([]);
  });

  test("無効なプラグインの画面は集めない", () => {
    const off = erasePlugin(
      definePlugin({
        id: "off",
        label: "o",
        icon: "hash",
        views: {
          teamColumn: () => [{ kind: "swatch", label: "x", color: { kind: "palette", number: 1 } }],
        },
      }),
    );
    expect(teamColumnViews(scopeOf({ plugins: [off] }), 0)).toEqual([]);
  });
});
