import { paletteColor } from "@any-bingo/contract/color.ts";
import { boardPort } from "@any-bingo/contract/ports/board.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import { describe, expect, test } from "vite-plus/test";

import { contextWith, setStateOf } from "#/__tests__/support.ts";
import { shapesPlugin } from "#/plugin.ts";
import { type ShapesState } from "#/state.ts";

describe("リセット権", () => {
  const granted: ShapesState["reset"] = { status: "granted", holder: 2, rights: [1, 1] };

  test("リセット権があれば、盤面の見出しにチームの色の再配置ボタンを出す", () => {
    const header = shapesPlugin.views?.boardHeader?.(contextWith({ reset: granted }), 1) ?? [];
    expect(header).toEqual([
      expect.objectContaining({
        kind: "button",
        icon: "shuffle",
        intent: { kind: "use-reset", boardIndex: 1 },
        tint: paletteColor(2),
      }),
    ]);
  });

  test("使うと、その盤面の種を引き直す命令を出し、権利を 1 つ使う", () => {
    const ops = shapesPlugin.handleIntent!(
      contextWith({ reset: granted }),
      { kind: "use-reset", boardIndex: 1 },
      NO_INPUT,
    );
    expect(ops).toContainEqual({
      kind: "command",
      port: boardPort.id,
      command: { kind: "reseed", boardIndex: 1 },
    });
    expect(setStateOf(ops).reset.rights).toEqual([1, 0]);
  });

  test("使った盤面の権利は、もう使えない", () => {
    const spent = { ...granted, rights: [1, 0] };
    expect(
      shapesPlugin.handleIntent!(
        contextWith({ reset: spent }),
        { kind: "use-reset", boardIndex: 1 },
        NO_INPUT,
      ),
    ).toEqual([]);
  });

  test("GM の判断を待つ間は、チームごとに権利を渡すボタンを出し、押すと両方の盤面の権利を配る", () => {
    const ctx = contextWith({ reset: { status: "awaiting-gm", holder: 0, rights: [] } });
    const header = shapesPlugin.views?.boardHeader?.(ctx, 0) ?? [];
    expect(header.filter((node) => node.kind === "button" && node.icon === "hand")).toHaveLength(2);
    const ops = shapesPlugin.handleIntent!(ctx, { kind: "grant-reset", team: 1 }, NO_INPUT);
    expect(setStateOf(ops).reset).toEqual({ status: "granted", holder: 1, rights: [1, 1] });
  });
});
