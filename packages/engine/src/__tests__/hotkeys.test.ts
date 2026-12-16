import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import { scopeOf } from "#/__tests__/support.ts";
import { hotkeyTargetOf, shownButtonsOf } from "#/hotkeys.ts";

type Intent = { readonly kind: string };

const button = (kind: string, extra: object = {}): ViewNode<Intent> => ({
  kind: "button",
  icon: "check",
  label: kind,
  intent: { kind },
  ...extra,
});

const RULE_A = { ruleId: "rule-a" };

const confirm = (extra: object = {}) => button("confirm", { hotkey: "enter", ...extra });

const stepsWith = (current: number): ViewNode<Intent> => ({
  kind: "steps",
  label: "帯",
  current,
  steps: [
    { icon: "crown", label: "a", quotas: [], actions: [button("first", { hotkey: "enter" })] },
    { icon: "check", label: "b", quotas: [], actions: [confirm()] },
  ],
});

const ruleWith = (nodes: readonly ViewNode<Intent>[], id = "rule-a", tag = 50) =>
  erasePlugin(
    definePlugin<{ readonly intent: Intent }>({
      id,
      tag,
      label: id,
      icon: "hash",
      slot: "rule",
      views: { guide: () => nodes },
    }),
  );

const targetOf = (nodes: readonly ViewNode<Intent>[], selection: { ruleId?: string } = RULE_A) =>
  hotkeyTargetOf(scopeOf({ plugins: [ruleWith(nodes)], selection }), "enter");

describe("キーに結ぶボタン", () => {
  test("帯では今の段のボタンだけが、今出ているボタンになる", () => {
    expect(shownButtonsOf([stepsWith(1)]).map(({ label }) => label)).toEqual(["confirm"]);
    expect(shownButtonsOf([stepsWith(0)]).map(({ label }) => label)).toEqual(["first"]);
  });

  test("入れ子の group の中のボタンも見つける", () => {
    const nested: ViewNode<Intent> = { kind: "group", arrangement: "row", children: [confirm()] };
    expect(targetOf([nested])).toEqual({ pluginId: "rule-a", intent: { kind: "confirm" } });
  });

  test("宣言されたキーのボタンの意図を、持ち主のプラグインの id と一緒に返す", () => {
    expect(targetOf([stepsWith(1)])).toEqual({ pluginId: "rule-a", intent: { kind: "confirm" } });
  });

  test("押せないボタンと、キーを持たないボタンは結ばない", () => {
    expect(targetOf([confirm({ disabled: true })])).toBeUndefined();
    expect(targetOf([button("plain")])).toBeUndefined();
  });

  test("選ばれていないルールの帯には結ばない", () => {
    expect(targetOf([confirm()], {})).toBeUndefined();
  });
});
