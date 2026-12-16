import { uint } from "@any-bingo/contract/codec/codec.ts";
import { ALLOW, deny, NO_OPS } from "@any-bingo/contract/op.ts";
import { definePlugin, erasePlugin, type AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { commandFor } from "@any-bingo/contract/port.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  COUNTER_TAG,
  addCommand,
  counterPort,
  counterProvider,
  layoutPlugin,
  scopeOf,
} from "#/__tests__/support.ts";
import { unwrapErr, unwrapOk } from "#/__tests__/unwrap.ts";
import { execute } from "#/execution.ts";
import { REACTION_ROUND_LIMIT } from "#/failures.ts";

const counter = erasePlugin(counterProvider);

type CounterShape = { readonly ports: readonly [typeof counterPort] };

const counterClient = (
  id: string,
  extra: Partial<Parameters<typeof definePlugin<CounterShape>>[0]> = {},
) =>
  erasePlugin(
    definePlugin<CounterShape>({
      id,
      label: id,
      icon: "hash",
      enabledByDefault: true,
      consumes: [counterPort],
      ...extra,
    }),
  );

const amountOf = (envelope: Parameters<typeof commandFor>[1]) =>
  commandFor(counterPort, envelope)?.amount;

const caller = counterClient("caller");

const plainCaller = erasePlugin(
  definePlugin({ id: "caller", label: "caller", icon: "hash", enabledByDefault: true }),
);

const runCommands = (plugins: AnyPluginDefinition[], amounts: number[], sections = {}) => {
  const scope = scopeOf({ plugins: [counter, caller, ...plugins], sections });
  const ctx = {
    command: (amount: number) => ({
      kind: "command" as const,
      port: counterPort.id,
      command: addCommand(amount),
    }),
  };
  return {
    scope,
    result: execute({ scope, origin: "caller", ops: amounts.map(ctx.command) }),
  };
};

describe("操作の適用", () => {
  test("命令は提供者の状態を変え、出どころのプラグインを付けて記録する", () => {
    const { result } = runCommands([], [3, 4]);
    const execution = unwrapOk(result);
    expect(execution.after.sections[COUNTER_TAG]).toBe(7);
    expect(execution.applied).toEqual([
      { port: "counter", command: addCommand(3), origin: "caller" },
      { port: "counter", command: addCommand(4), origin: "caller" },
    ]);
    expect(execution.before.sections[COUNTER_TAG]).toBeUndefined();
  });

  test("set-state は出どころの共有状態を置き換え、set-local は出どころの端末の状態を置き換える", () => {
    const scope = scopeOf({ plugins: [counter], locals: { counter: "old" } });
    const execution = unwrapOk(
      execute({
        scope,
        origin: "counter",
        ops: [
          { kind: "set-state", value: 9 },
          { kind: "set-local", value: "new" },
        ],
      }),
    );
    expect(execution.after.sections[COUNTER_TAG]).toBe(9);
    expect(execution.after.locals.get("counter")).toBe("new");
    expect(execution.applied).toEqual([]);
  });

  test("状態を持たないプラグインが set-state を出すと、種類の付いた失敗になる", () => {
    const scope = scopeOf({ plugins: [plainCaller] });
    const failure = unwrapErr(
      execute({ scope, origin: "caller", ops: [{ kind: "set-state", value: 1 }] }),
    );
    expect(failure.problem).toEqual({ kind: "no-state", pluginId: "caller" });
  });

  test("提供者のいないポートへの命令と、命令を持たないポートへの命令は失敗する", () => {
    const scope = scopeOf({ plugins: [plainCaller] });
    const missing = unwrapErr(
      execute({
        scope,
        origin: "caller",
        ops: [{ kind: "command", port: "counter", command: addCommand(1) }],
      }),
    );
    expect(missing.problem).toEqual({ kind: "no-provider", port: "counter" });
    const noCommand = unwrapErr(
      execute({ scope, origin: "caller", ops: [{ kind: "command", port: "teams", command: {} }] }),
    );
    expect(noCommand.problem).toEqual({ kind: "no-command", port: "teams" });
  });

  test("有効でないプラグインを出どころにすると失敗する", () => {
    const scope = scopeOf({ plugins: [counter] });
    expect(unwrapErr(execute({ scope, origin: "ghost", ops: [] })).problem).toEqual({
      kind: "unknown-origin",
      origin: "ghost",
    });
  });
});

describe("判定", () => {
  const limiter = counterClient("limiter", {
    judge: (_ctx, envelope) => ((amountOf(envelope) ?? 0) > 5 ? deny("block") : ALLOW),
  });
  const nudger = counterClient("nudger", {
    judge: (_ctx, envelope) => ((amountOf(envelope) ?? 0) > 2 ? deny("hint") : ALLOW),
  });

  test("block が 1 つでもあれば入力全体を拒み、状態を変えない", () => {
    const { scope, result } = runCommands([limiter], [1, 6]);
    const failure = unwrapErr(result);
    expect(failure.problem).toMatchObject({ kind: "denied", by: "limiter" });
    expect(scope.snapshot.sections[COUNTER_TAG]).toBeUndefined();
  });

  test("出どころのプラグイン自身の判定にも従う", () => {
    const selfLimited = counterClient("caller", {
      judge: (_ctx, envelope) => ((amountOf(envelope) ?? 0) > 5 ? deny("block") : ALLOW),
    });
    const scope = scopeOf({ plugins: [counter, selfLimited] });
    const result = execute({
      scope,
      origin: "caller",
      ops: [{ kind: "command", port: "counter", command: addCommand(9) }],
    });
    expect(unwrapErr(result).problem).toMatchObject({ kind: "denied", by: "caller" });
  });

  test("hint だけなら通し、結果に印として残す", () => {
    const { result } = runCommands([nudger], [1, 3]);
    const execution = unwrapOk(result);
    expect(execution.after.sections[COUNTER_TAG]).toBe(4);
    expect(execution.hints).toEqual([
      {
        plugin: "nudger",
        command: { port: "counter", command: addCommand(3), origin: "caller" },
        strength: "hint",
      },
    ]);
  });

  test("命令でない操作 (set-local) は判定にかけない", () => {
    const denyAll = counterClient("deny-all", { judge: () => deny("block") });
    const scope = scopeOf({ plugins: [counter, caller, denyAll] });
    const result = execute({ scope, origin: "caller", ops: [{ kind: "set-local", value: 1 }] });
    expect(result.ok).toBe(true);
  });
});

describe("反応", () => {
  const doubler = counterClient("doubler", {
    react: (ctx, applied) =>
      applied
        .filter((envelope) => amountOf(envelope) === 1)
        .map(() => ctx.command(counterPort, addCommand(10))),
  });

  test("適用された命令に反応した操作も、同じ実行の中で適用し、記録する", () => {
    const { result } = runCommands([doubler], [1]);
    const execution = unwrapOk(result);
    expect(execution.after.sections[COUNTER_TAG]).toBe(11);
    expect(execution.applied.map((e) => [e.origin, amountOf(e)])).toEqual([
      ["caller", 1],
      ["doubler", 10],
    ]);
  });

  test("反応で出た操作は判定にかけない", () => {
    const refuseTens = counterClient("refuse-tens", {
      judge: (_ctx, envelope) => (amountOf(envelope) === 10 ? deny("block") : ALLOW),
    });
    const { result } = runCommands([doubler, refuseTens], [1]);
    expect(unwrapOk(result).after.sections[COUNTER_TAG]).toBe(11);
  });

  test("新しく適用した命令だけを次の回に渡し、出なくなったら止まる", () => {
    const seen: number[][] = [];
    const watcher = counterClient("watcher", {
      react: (ctx, applied) => {
        seen.push(applied.map((e) => amountOf(e) ?? -1));
        return applied.some((e) => amountOf(e) === 1)
          ? [ctx.command(counterPort, addCommand(2))]
          : NO_OPS;
      },
    });
    unwrapOk(runCommands([watcher], [1]).result);
    expect(seen).toEqual([[1], [2]]);
  });

  test("反応が止まらなければ全体を取り消して、種類の付いた失敗を返す", () => {
    const runaway = counterClient("runaway", {
      react: (ctx) => [ctx.command(counterPort, addCommand(1))],
    });
    const { scope, result } = runCommands([runaway], [1]);
    expect(unwrapErr(result).problem).toEqual({
      kind: "reaction-limit",
      limit: REACTION_ROUND_LIMIT,
    });
    expect(scope.snapshot.sections[COUNTER_TAG]).toBeUndefined();
  });

  test("反応は、命令を適用した後の状態を読んで決められる", () => {
    const capper = erasePlugin(
      definePlugin<CounterShape & { readonly local: string }>({
        id: "capper",
        label: "c",
        icon: "hash",
        enabledByDefault: true,
        consumes: [counterPort],
        local: { persistence: "session", empty: () => "", accept: () => undefined },
        react: (ctx) => (ctx.read(counterPort) > 5 ? [ctx.setLocal("over")] : NO_OPS),
      }),
    );
    const { result } = runCommands([capper], [9]);
    expect(unwrapOk(result).after.locals.get("capper")).toBe("over");
  });
});

describe("盤面の引き直し", () => {
  const roundState = erasePlugin(
    definePlugin<{ readonly state: number }>({
      id: "round-state",
      tag: 60,
      label: "r",
      icon: "hash",
      enabledByDefault: true,
      state: { codec: uint({ max: 9 }), lifetime: "round", empty: () => 0 },
    }),
  );
  const tilesState = erasePlugin(
    definePlugin<{ readonly state: number }>({
      id: "tiles-state",
      tag: 61,
      label: "t",
      icon: "hash",
      enabledByDefault: true,
      state: { codec: uint({ max: 9 }), lifetime: "tiles", empty: () => 0 },
    }),
  );
  const reseedOp = (boardIndex: number) => ({
    kind: "command" as const,
    port: boardPort.id,
    command: { kind: "reseed" as const, boardIndex },
  });
  const sections = { 60: 5, 61: 6 };

  test("盤面の種を、今の種と盤面の番号から決定的に変え、同じ入力なら同じ結果になる", () => {
    const scope = scopeOf({
      plugins: [roundState, tilesState, plainCaller],
      sections,
      perBoardSeed: true,
      boardCount: 2,
    });
    const a = unwrapOk(execute({ scope, origin: "caller", ops: [reseedOp(1)] }));
    const b = unwrapOk(execute({ scope, origin: "caller", ops: [reseedOp(1)] }));
    expect(a.after.boards.boards.map(({ seed }) => seed)).toEqual(
      b.after.boards.boards.map(({ seed }) => seed),
    );
    expect(a.after.boards.boards[0]?.seed).toBe(scope.snapshot.boards.boards[0]?.seed);
    expect(a.after.boards.boards[1]?.seed).not.toBe(scope.snapshot.boards.boards[1]?.seed);
    expect(a.applied).toEqual([
      { port: "board", command: { kind: "reseed", boardIndex: 1 }, origin: "caller" },
    ]);
  });

  test("種が共通のときは、すべての盤面の種が変わる", () => {
    const scope = scopeOf({ plugins: [plainCaller], boardCount: 2 });
    const { after } = unwrapOk(execute({ scope, origin: "caller", ops: [reseedOp(0)] }));
    const seeds = after.boards.boards.map(({ seed }) => seed);
    expect(seeds[0]).toBe(seeds[1]);
    expect(seeds[0]).not.toBe(scope.snapshot.boards.boards[0]?.seed);
  });

  test("寿命が round の状態は残し、tiles の状態は配置が種に依存するときだけ消す", () => {
    const independent = scopeOf({ plugins: [roundState, tilesState, plainCaller], sections });
    expect(
      unwrapOk(execute({ scope: independent, origin: "caller", ops: [reseedOp(0)] })).after
        .sections,
    ).toEqual({ 60: 5, 61: 6 });
    const dependent = scopeOf({
      plugins: [roundState, tilesState, plainCaller],
      layouts: [layoutPlugin("layout-seeded", 1, true)],
      sections,
    });
    expect(
      unwrapOk(execute({ scope: dependent, origin: "caller", ops: [reseedOp(0)] })).after.sections,
    ).toEqual({ 60: 5, 61: 0 });
  });

  test("引き直しは、ほかのプラグインの判定と反応にも渡る", () => {
    const sawReseed: string[] = [];
    const watcher = erasePlugin(
      definePlugin({
        id: "watcher",
        label: "w",
        icon: "hash",
        enabledByDefault: true,
        react: (_ctx, applied) => {
          sawReseed.push(...applied.map((e) => e.port));
          return NO_OPS;
        },
      }),
    );
    const scope = scopeOf({ plugins: [watcher, plainCaller] });
    unwrapOk(execute({ scope, origin: "caller", ops: [reseedOp(0)] }));
    expect(sawReseed).toEqual(["board"]);
  });
});

describe("配置の設定の変更", () => {
  type WideShape = { readonly state: number };
  const widthLayout = erasePlugin(
    definePlugin<WideShape>({
      id: "layout-width",
      tag: 1,
      label: "w",
      icon: "hash",
      slot: "layout",
      state: { codec: uint({ max: 9 }), lifetime: "lattice", empty: () => 1 },
      layout: {
        seedDependent: false,
        lattice: ({ options }) => ({ width: options, height: 1 }),
        compute: ({ options }) => ({
          lattice: { width: options, height: 1 },
          present: new Uint8Array(options).fill(1),
          rects: Array.from({ length: options }, (_, x) => ({ x, y: 0, width: 1, height: 1 })),
          contentSlots: options,
        }),
      },
    }),
  );

  test("配置のプラグインが自分の状態を変えたら、盤面の事実を計算し直す", () => {
    const scope = scopeOf({ plugins: [], layouts: [widthLayout], sections: { 1: 2 } });
    const failure = execute({
      scope,
      origin: "layout-width",
      ops: [{ kind: "set-state", value: 4 }],
    });
    expect(unwrapOk(failure).after.boards.boards[0]?.rects).toHaveLength(4);
  });
});
