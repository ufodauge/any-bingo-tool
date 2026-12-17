import { decodeFromBytes, encodeToBytes } from "@any-bingo/contract/codec/codec.ts";
import { ALLOW, deny } from "@any-bingo/contract/op.ts";
import { boardPort, topologyOf } from "@any-bingo/contract/ports/board.ts";
import { tileColorPort } from "@any-bingo/contract/ports/tileColor.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { boardsOfRects } from "@any-bingo/engine/testing/boards.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  contextOf,
  OTHELLO_TAG,
  placeTool,
  stateOf,
  tileTarget,
  unitTile,
} from "#/__tests__/support.ts";
import { isPlaceable, placeableKeysOf } from "#/placement.ts";
import { othelloPlugin } from "#/plugin.ts";
import { othelloState } from "#/state.ts";

const SIDE = 5;
const CENTER_3X3 = [6, 7, 8, 11, 12, 13, 16, 17, 18];
const WINNER_PLACING = { winner: 1, stage: 0 };

const markAt = (scene: Parameters<typeof contextOf>[0], key: number) =>
  othelloPlugin.decorateTile?.(contextOf(scene), {
    boardIndex: 0,
    tile: unitTile(SIDE, key),
    tileIndex: key,
  })?.marks;

const paintEnvelope = (keys: number[], color: number, origin = "fill") => ({
  port: tileColorPort.id,
  command: { kind: "paint", boardIndex: 0, keys, color },
  origin,
});

const topologyOfScene = (ctx: ReturnType<typeof contextOf>) =>
  topologyOf(ctx.read(boardPort).boards[0]!);

const placeBoard = (painted: Record<number, number>, isFirstRound: boolean) => ({
  topology: topologyOfScene(contextOf({ painted })),
  isPainted: (key: number) => key in painted,
  isFirstRound,
});

describe("置けるマス", () => {
  test("最初のターンは、中央の 3x3 のマスだけ置ける", () => {
    expect(placeableKeysOf(placeBoard({}, true))).toEqual(CENTER_3X3);
  });

  test("最初のターンでも、塗られたマスには置けない", () => {
    expect(placeableKeysOf(placeBoard({ 12: 1 }, true))).not.toContain(12);
  });

  test("2 ターン目以降は、塗られたマスに 8 方向で隣接する空きマスだけ置ける", () => {
    expect(placeableKeysOf(placeBoard({ 12: 1 }, false))).toEqual([6, 7, 8, 11, 13, 16, 17, 18]);
  });

  test("2 ターン目以降は、塗られたマスから離れたマスに置けない", () => {
    const board = placeBoard({ 12: 1 }, false);
    expect([0, 2, 4, 20, 24].some((key) => isPlaceable(board, key))).toBe(false);
  });

  test("まだ確定していない下書きのマスへの隣接は数えない", () => {
    const draft = [{ team: 1, boardIndex: 0, key: 6 }];
    const state = stateOf({ ...WINNER_PLACING, completedRounds: 1, draft });
    expect(markAt({ painted: { 12: 1 }, state }, 0)).toEqual(["discouraged"]);
  });

  test("大きさが可変のマスは、外形に接していれば隣接とする", () => {
    const rects = [
      { x: 0, y: 0, width: 2, height: 2 },
      ...Array.from({ length: SIDE * SIDE }, (_, i) => ({
        x: i % SIDE,
        y: Math.floor(i / SIDE),
        width: 1,
        height: 1,
      })).filter(({ x, y }) => !(x < 2 && y < 2)),
    ];
    const ctx = contextOf({ boards: boardsOfRects(SIDE, [rects]), painted: { 0: 1 } });
    const board = {
      topology: topologyOfScene(ctx),
      isPainted: (key: number) => key === 0,
      isFirstRound: false,
    };
    expect(placeableKeysOf(board)).toEqual([2, 7, 10, 11, 12]);
  });
});

describe("置くマスを選ぶ道具", () => {
  const click = (key: number, scene: Parameters<typeof contextOf>[0]) =>
    placeTool().click?.(contextOf(scene), tileTarget(key));

  test("勝者が決まる前は何もしない", () => {
    expect(click(12, {})).toEqual([]);
  });

  test("勝者のチームの下書きにマスを入れ、もう一度押すと外す", () => {
    const [op] = click(12, { state: stateOf(WINNER_PLACING) }) ?? [];
    expect(op).toEqual({
      kind: "set-state",
      value: stateOf({ ...WINNER_PLACING, draft: [{ team: 1, boardIndex: 0, key: 12 }] }),
    });
    const drafted = stateOf({ ...WINNER_PLACING, draft: [{ team: 1, boardIndex: 0, key: 12 }] });
    expect(click(12, { state: drafted })).toEqual([
      { kind: "set-state", value: stateOf(WINNER_PLACING) },
    ]);
  });

  test("勝者の手数 2 を超えては入れない", () => {
    const full = stateOf({
      ...WINNER_PLACING,
      draft: [
        { team: 1, boardIndex: 0, key: 12 },
        { team: 1, boardIndex: 0, key: 13 },
      ],
    });
    expect(click(7, { state: full })).toEqual([]);
  });

  test("拒む設定では、置けないマスを下書きに入れない", () => {
    expect(click(0, { state: stateOf(WINNER_PLACING, "block") })).toEqual([]);
  });

  test("表示だけの設定では、置けないマスも下書きに入れられる", () => {
    expect(click(0, { state: stateOf(WINNER_PLACING, "hint") })).toHaveLength(1);
  });

  test("自分のルールが有効なときだけ使える道具として宣言する", () => {
    expect(placeTool().onlyWhenOwnSlotActive).toBe(true);
    expect(placeTool().listensTo).toEqual(["tile"]);
  });
});

describe("盤面の見た目", () => {
  test("下書きのマスに draft の印を出す", () => {
    const state = stateOf({ ...WINNER_PLACING, draft: [{ team: 1, boardIndex: 0, key: 12 }] });
    expect(markAt({ state }, 12)).toEqual(["draft"]);
  });

  test("表示だけの設定では、置けない空きマスに discouraged を出す", () => {
    expect(markAt({ state: stateOf(WINNER_PLACING, "hint") }, 0)).toEqual(["discouraged"]);
  });

  test("拒む設定では、置けない空きマスに unavailable を出す", () => {
    expect(markAt({ state: stateOf(WINNER_PLACING, "block") }, 0)).toEqual(["unavailable"]);
  });

  test("置ける空きマスには candidate を出し、塗られたマスには印を出さない", () => {
    const scene = { painted: { 6: 1 }, state: stateOf(WINNER_PLACING) };
    expect([markAt(scene, 12), markAt(scene, 6)]).toEqual([["candidate"], undefined]);
  });

  test("置ける数を使い切ったら、置けるマスの candidate を外す", () => {
    const draft = [
      { team: 1, boardIndex: 0, key: 12 },
      { team: 1, boardIndex: 0, key: 13 },
    ];
    expect(markAt({ state: stateOf({ ...WINNER_PLACING, draft }) }, 7)).toBeUndefined();
  });

  test("勝者を待っているあいだは、置けないマスの印を出さず、盤面を idle で弱める", () => {
    expect(markAt({}, 0)).toEqual(["idle"]);
  });

  test("下書きのマスに、置くチームの代表色を予告の色として返す", () => {
    const state = stateOf({ winner: 2, stage: 0, draft: [{ team: 2, boardIndex: 0, key: 12 }] });
    const decoration = othelloPlugin.decorateTile?.(contextOf({ state }), {
      boardIndex: 0,
      tile: unitTile(SIDE, 12),
      tileIndex: 12,
    });
    expect(decoration?.preview).toEqual({ kind: "palette", number: 2 });
  });
});

describe("確定", () => {
  const confirmOps = (scene: Parameters<typeof contextOf>[0]) =>
    othelloPlugin.handleIntent?.(contextOf(scene), { kind: "confirm-draft" }, NO_INPUT) ?? [];

  const paintOps = (ops: ReturnType<typeof confirmOps>) =>
    ops.filter((op) => op.kind === "command").map((op) => op.command);

  test("置いたマスを自分の色で塗り、挟んだ相手のマスもひっくり返す", () => {
    const state = stateOf({
      ...WINNER_PLACING,
      completedRounds: 1,
      draft: [{ team: 1, boardIndex: 0, key: 10 }],
    });
    const ops = confirmOps({ painted: { 11: 2, 12: 1 }, state });
    expect(paintOps(ops)).toEqual([{ kind: "paint", boardIndex: 0, keys: [10, 11], color: 1 }]);
  });

  test("勝者の確定のあと、手番は敗者の段階へ進み下書きは空になる", () => {
    const state = stateOf({ ...WINNER_PLACING, draft: [{ team: 1, boardIndex: 0, key: 12 }] });
    const [first] = confirmOps({ state });
    expect(first).toEqual({
      kind: "set-state",
      value: stateOf({ winner: 1, stage: 1, draft: [] }),
    });
  });

  test("敗者の確定でラウンドが終わり、勝者の宣言を待つ", () => {
    const state = stateOf({ winner: 1, stage: 1 });
    expect(confirmOps({ state })[0]).toEqual({
      kind: "set-state",
      value: stateOf({ completedRounds: 1 }),
    });
  });

  test("相手のマスを挟まなければ、置いたマスだけ塗る", () => {
    const state = stateOf({ ...WINNER_PLACING, draft: [{ team: 1, boardIndex: 0, key: 12 }] });
    expect(paintOps(confirmOps({ state }))).toEqual([
      { kind: "paint", boardIndex: 0, keys: [12], color: 1 },
    ]);
  });

  test("2 マスは置いた後の盤面で同時に判定してひっくり返す", () => {
    const state = stateOf({
      ...WINNER_PLACING,
      completedRounds: 1,
      draft: [
        { team: 1, boardIndex: 0, key: 10 },
        { team: 1, boardIndex: 0, key: 13 },
      ],
    });
    const ops = confirmOps({ painted: { 11: 2, 12: 2 }, state });
    expect(paintOps(ops)).toEqual([
      { kind: "paint", boardIndex: 0, keys: [10, 13, 11, 12], color: 1 },
    ]);
  });

  test("勝者の宣言で、勝者を状態に入れる", () => {
    const [op] =
      othelloPlugin.handleIntent?.(contextOf({}), { kind: "declare-winner", team: 2 }, NO_INPUT) ??
      [];
    expect(op).toEqual({ kind: "set-state", value: stateOf({ winner: 2 }) });
  });
});

describe("段の帯", () => {
  const guide = (scene: Parameters<typeof contextOf>[0]) => {
    const [node] = othelloPlugin.views?.guide?.(contextOf(scene)) ?? [];
    if (node?.kind !== "steps") throw new Error("steps node is missing");
    return node;
  };
  const FULL_BOARD = Object.fromEntries(Array.from({ length: SIDE * SIDE }, (_, key) => [key, 1]));

  test("勝者を選ぶ・置く・確定・置く・確定・終わりの 6 つの段を並べる", () => {
    expect(guide({}).steps.map(({ icon }) => icon)).toEqual([
      "dot",
      "square-plus",
      "dot",
      "square-plus",
      "dot",
      "flag",
    ]);
  });

  test("勝者を待っているあいだは先頭、勝者が決まれば置く段が今の段になる", () => {
    expect(guide({}).current).toBe(0);
    expect(guide({ state: stateOf(WINNER_PLACING) }).current).toBe(1);
  });

  test("置けるマスがなくなったら、今の段は最後の段になり、操作は新しいゲームだけになる", () => {
    const node = guide({ painted: FULL_BOARD, state: stateOf({ completedRounds: 3 }) });
    expect(node.current).toBe(5);
    expect(node.steps[5]).toMatchObject({ label: "置けるマスがなく、終わり" });
    expect(node.actions).toMatchObject([{ kind: "button", icon: "play" }]);
  });

  test("押せる操作は、勝者を選ぶボタンか確定のボタンだけで、下書きを消すボタンは無い", () => {
    const iconsAt = (scene: Parameters<typeof contextOf>[0]) =>
      guide(scene).actions.map((node) => node.kind === "button" && node.icon);
    expect(iconsAt({})).toEqual(["crown", "crown"]);
    expect(iconsAt({ state: stateOf(WINNER_PLACING) })).toEqual(["check"]);
  });

  test("盤面の見出しには何も出さない", () => {
    expect(Object.keys(othelloPlugin.views ?? {})).not.toContain("boardHeader");
  });

  test("置けるマスがなくなったら、盤面のマスを idle で弱める", () => {
    expect(markAt({ painted: FULL_BOARD, state: stateOf({ completedRounds: 3 }) }, 0)).toEqual([
      "idle",
    ]);
  });
});

describe("新しいゲーム", () => {
  const newGame = (scene: Parameters<typeof contextOf>[0]) =>
    othelloPlugin.handleIntent?.(contextOf(scene), { kind: "new-game" }, NO_INPUT) ?? [];

  test("手番を空に戻し、強制の度合いは残し、塗られたマスを消す", () => {
    const state = stateOf({ ...WINNER_PLACING, completedRounds: 2 }, "block");
    const ops = newGame({ painted: { 6: 1, 7: 2 }, state });
    expect(ops[0]).toEqual({ kind: "set-state", value: stateOf({}, "block") });
    expect(ops.slice(1).map((op) => op.kind === "command" && op.command)).toEqual([
      { kind: "paint", boardIndex: 0, keys: [6, 7], color: 0 },
    ]);
  });
});

describe("置く道具の既定", () => {
  test("自分のルールが選ばれている間は既定の道具になる", () => {
    expect(placeTool().defaultWhenOwnSlotActive).toBe(true);
  });
});

describe("強制の度合い", () => {
  test("設定に、ルールの設定として強制の切り替えを出す", () => {
    expect(othelloPlugin.views?.settings?.group).toBe("rule");
    const [node] = othelloPlugin.views?.settings?.render(contextOf({})) ?? [];
    expect(node).toMatchObject({ kind: "segmented", selected: 0 });
  });

  test("選んだ度合いを状態に保存する", () => {
    const [op] =
      othelloPlugin.handleIntent?.(
        contextOf({}),
        { kind: "choose-enforcement" },
        { kind: "number", value: 1 },
      ) ?? [];
    expect(op).toEqual({ kind: "set-state", value: stateOf({}, "block") });
  });

  const judge = (keys: number[], enforcement: "hint" | "block", color = 1, origin = "fill") =>
    othelloPlugin.judge?.(
      contextOf({ painted: { 12: 1 }, state: stateOf({ completedRounds: 1 }, enforcement) }),
      paintEnvelope(keys, color, origin),
    );

  test("置けないマスへのほかのプラグインの塗りを、表示だけなら hint で判定する", () => {
    expect(judge([0], "hint")).toEqual(deny("hint"));
  });

  test("置けないマスへのほかのプラグインの塗りを、拒むなら block で判定する", () => {
    expect(judge([0], "block")).toEqual(deny("block"));
  });

  test("置けるマスへの塗りと、消す塗りと、塗られたマスの塗り直しは通す", () => {
    expect([judge([6], "block"), judge([0], "block", 0), judge([12], "block", 2)]).toEqual([
      ALLOW,
      ALLOW,
      ALLOW,
    ]);
  });

  test("自分が出した塗りは判定しない", () => {
    expect(judge([0], "block", 1, othelloPlugin.id)).toEqual(ALLOW);
  });
});

describe("宣言", () => {
  test("ルールとして、盤面 1 枚・サイズ 5/7/9・2 チームを条件にする", () => {
    expect(othelloPlugin.slot).toBe("rule");
    expect(othelloPlugin.tag).toBe(31);
    expect(othelloPlugin.conditions).toEqual([
      { kind: "board-count", equals: 1 },
      { kind: "board-size", oneOf: [5, 7, 9] },
      { kind: "team-count", equals: 2 },
    ]);
  });

  test("状態はバイト列に書いて読むと同じになる", () => {
    const state = stateOf(
      { completedRounds: 2, stage: 1, winner: 2, draft: [{ team: 2, boardIndex: 0, key: 7 }] },
      "block",
    );
    const bytes = Uint8Array.from(encodeToBytes(othelloState.codec, state));
    expect(decodeFromBytes(othelloState.codec, bytes)).toEqual(state);
  });

  test("リセットで手番を初めに戻し、強制の度合いは残す", () => {
    const reset = othelloState.reset?.(stateOf({ completedRounds: 4, winner: 1 }, "block"), {
      kind: "all",
    });
    expect(reset).toEqual(stateOf({}, "block"));
  });

  test("状態の節の番号は tag と一致する", () => {
    expect(OTHELLO_TAG).toBe(othelloPlugin.tag);
  });
});
