import { ALLOW, deny, NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, erasePlugin } from "@any-bingo/contract/plugin.ts";
import { commandFor } from "@any-bingo/contract/port.ts";
import type { Target } from "@any-bingo/contract/target.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  COUNTER_TAG,
  addCommand,
  counterPort,
  counterProvider,
  scopeOf,
} from "#/__tests__/support.ts";
import { unwrapErr, unwrapOk } from "#/__tests__/unwrap.ts";
import {
  applyIntent,
  clickTool,
  enterTool,
  ghostOf,
  isDroppable,
  pressTool,
  previewPress,
  releaseTool,
} from "#/gestures.ts";
import { collectTools } from "#/tools.ts";

type ToolShape = {
  readonly ports: readonly [typeof counterPort];
  readonly memo: number;
  readonly intent: { readonly kind: "bump" };
};

const tile = (key: number): Target => ({ kind: "tile", boardIndex: 0, key });
const edge: Target = { kind: "edge", boardIndex: 0, edge: 1 };

const clicker = erasePlugin(
  definePlugin<ToolShape>({
    id: "clicker",
    label: "c",
    icon: "hash",
    enabledByDefault: true,
    consumes: [counterPort],
    tools: [
      {
        id: "click",
        label: "click",
        icon: "hash",
        listensTo: ["tile"],
        click: (ctx, target) =>
          target.kind === "tile" ? [ctx.command(counterPort, addCommand(target.key))] : NO_OPS,
      },
      {
        id: "drag",
        label: "drag",
        icon: "hash",
        listensTo: ["tile"],
        press: (ctx, target) => ({
          ops: target.kind === "tile" ? [ctx.command(counterPort, addCommand(target.key))] : NO_OPS,
          memo: 1,
        }),
        enter: (ctx, target, memo) => ({
          ops: target.kind === "tile" ? [ctx.command(counterPort, addCommand(target.key))] : NO_OPS,
          memo: memo + 1,
        }),
        release: (ctx, _target, memo) => [ctx.command(counterPort, addCommand(memo * 10))],
      },
    ],
    handleIntent: (ctx, intent) =>
      intent.kind === "bump" ? [ctx.command(counterPort, addCommand(50))] : NO_OPS,
  }),
);

const grabber = erasePlugin(
  definePlugin<{ readonly memo: number }>({
    id: "grabber",
    label: "g",
    icon: "hash",
    enabledByDefault: true,
    tools: [
      {
        id: "carry",
        label: "carry",
        icon: "hash",
        listensTo: ["tile"],
        grabbable: (_ctx, target) => target.kind === "tile" && target.key < 5,
        ghost: () => ({ kind: "tile", features: [10] }),
        droppable: (_ctx, target, memo) => target.kind === "tile" && target.key === memo,
      },
    ],
  }),
);

const limiter = erasePlugin(
  definePlugin({
    id: "limiter",
    label: "l",
    icon: "hash",
    enabledByDefault: true,
    judge: (_ctx, envelope) => {
      const amount = commandFor(counterPort, envelope)?.amount ?? 0;
      if (amount === 9) return deny("block");
      return amount > 4 ? deny("hint") : ALLOW;
    },
  }),
);

const scope = scopeOf({ plugins: [erasePlugin(counterProvider), clicker, limiter, grabber] });
const entryOf = (id: string) => collectTools(scope.resolution).find((entry) => entry.id === id)!;
const total = (execution: { after: { sections: Record<number, unknown> } }) =>
  execution.after.sections[COUNTER_TAG];

describe("身ぶり", () => {
  test("click は、道具のプラグインを出どころとして操作を実行する", () => {
    const execution = unwrapOk(clickTool(scope, entryOf("clicker.click"), tile(3)));
    expect(total(execution)).toBe(3);
    expect(execution.applied[0]?.origin).toBe("clicker");
  });

  test("press と enter が返す memo を、次の呼び出しに渡して release まで持ち回る", () => {
    const drag = entryOf("clicker.drag");
    const pressed = unwrapOk(pressTool(scope, drag, tile(1)));
    expect(pressed.memo).toBe(1);
    const entered = unwrapOk(enterTool(scope, drag, tile(2), pressed.memo));
    expect(entered.memo).toBe(2);
    const released = unwrapOk(releaseTool(scope, drag, tile(2), entered.memo));
    expect(total(released)).toBe(20);
  });

  test("道具が聞いていない種類の対象は無視し、状態を変えない", () => {
    const drag = entryOf("clicker.drag");
    expect(unwrapOk(clickTool(scope, entryOf("clicker.click"), edge)).applied).toEqual([]);
    const pressed = unwrapOk(pressTool(scope, drag, edge));
    expect(pressed.execution.after).toBe(scope.snapshot);
    expect(unwrapOk(enterTool(scope, drag, edge, 7)).memo).toBe(7);
    expect(unwrapOk(releaseTool(scope, drag, edge, 1)).after).toBe(scope.snapshot);
  });

  test("拒否された操作は、失敗として返り、状態が変わらない", () => {
    const failure = unwrapErr(clickTool(scope, entryOf("clicker.click"), tile(9)));
    expect(failure.problem).toMatchObject({ kind: "denied", by: "limiter" });
  });

  test("意図は、プラグインの handleIntent を通して実行する", () => {
    const execution = unwrapOk(applyIntent(scope, "clicker", { kind: "bump" }, NO_INPUT));
    expect(total(execution)).toBe(50);
  });

  test("有効でないプラグインの意図は失敗になる", () => {
    expect(unwrapErr(applyIntent(scope, "ghost", {}, NO_INPUT)).problem.kind).toBe(
      "unknown-origin",
    );
  });
});

describe("つかんで落とす", () => {
  const carry = () => entryOf("grabber.carry");

  test("つかめる対象のときだけ、つかんだ姿を返す", () => {
    expect(ghostOf(scope, carry(), tile(2))).toEqual({ kind: "tile", features: [10] });
    expect(ghostOf(scope, carry(), tile(7))).toBeUndefined();
    expect(ghostOf(scope, carry(), edge)).toBeUndefined();
  });

  test("落とせるかは、道具の宣言と memo で決め、聞いていない対象と宣言のない道具は落とせない", () => {
    expect(isDroppable(scope, carry(), tile(3), 3)).toBe(true);
    expect(isDroppable(scope, carry(), tile(3), 4)).toBe(false);
    expect(isDroppable(scope, carry(), edge, 3)).toBe(false);
    expect(isDroppable(scope, entryOf("clicker.drag"), tile(3), 3)).toBe(false);
  });
});

describe("判定の先読み", () => {
  test("押したら起きることを判定し、許す・示すだけ・拒むを返す", () => {
    const click = entryOf("clicker.click");
    expect(previewPress(scope, click, tile(2))).toEqual(ALLOW);
    expect(previewPress(scope, click, tile(5))).toEqual(deny("hint"));
    expect(previewPress(scope, click, tile(9))).toEqual(deny("block"));
  });

  test("click が無い道具は press の操作で判定する", () => {
    expect(previewPress(scope, entryOf("clicker.drag"), tile(9))).toEqual(deny("block"));
  });

  test("先読みは状態を変えない", () => {
    previewPress(scope, entryOf("clicker.click"), tile(3));
    expect(scope.snapshot.sections[COUNTER_TAG]).toBeUndefined();
  });

  test("道具が聞いていない対象は、許す", () => {
    expect(previewPress(scope, entryOf("clicker.click"), edge)).toEqual(ALLOW);
  });
});
