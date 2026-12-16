import { remediesFor } from "@any-bingo/engine/conditions.ts";
import { describe, expect, test } from "vite-plus/test";

import {
  currentStatus,
  gameWith,
  renderWith,
  stubBrowser,
  type Store,
} from "#/app/__tests__/support.tsx";
import { LAYOUT_RANDOM_RECTS_ID } from "#/app/plugins.ts";
import { builtinRegistry } from "#/app/registry.ts";
import { applyRemediesAtom } from "#/app/remedies.ts";
import { boardsQueryAtom, resolutionAtom, teamsQueryAtom, togglePluginAtom } from "#/app/scope.ts";
import { editStatusAtom, gameStatusAtom, undoAtom } from "#/app/status.ts";
import { withLayoutMode, withRuleTag } from "#/app/statusEdits.ts";
import { blockReasonLabelOf } from "#/features/settings/blockReason.ts";
import { RuleSelector } from "#/features/settings/RuleSelector.tsx";
import { teamsCountAtom } from "#/features/store/teamMembers.ts";
import { ruleMessages } from "#/messages/rules.ts";

stubBrowser();

const BINGO = "rule-bingo";
const SHAPES = "rule-shapes";
const OTHELLO = "rule-othello";

const tagOf = (id: string): number => builtinRegistry.pluginById(id)!.tag!;

const choose = (store: Store, ruleId: string): void => {
  store.set(editStatusAtom, (status) => withRuleTag(status, tagOf(ruleId)));
};

const availabilityOf = (store: Store, id: string) => store.get(resolutionAtom).availability.get(id);

const isActive = (store: Store, id: string): boolean =>
  store.get(resolutionAtom).active.pluginById(id) !== undefined;

const fit = (store: Store, ruleId: string): void => {
  const rule = builtinRegistry.pluginById(ruleId)!;
  store.set(
    applyRemediesAtom,
    remediesFor(rule.conditions ?? [], {
      boards: store.get(boardsQueryAtom),
      teams: store.get(teamsQueryAtom),
    }),
  );
};

const ruleSelectorHtml = (store: Store): string => renderWith(store, <RuleSelector />);

describe("ルールの選択", () => {
  test("盤面が 1 枚のとき、ビンゴは盤面の枚数の条件で止まり、理由が出る", () => {
    const store = gameWith();
    choose(store, BINGO);

    const availability = availabilityOf(store, BINGO);

    expect(availability?.kind).toBe("blocked");
    expect(availability?.kind === "blocked" && blockReasonLabelOf(availability.reason)).toBe(
      ruleMessages.conditions.boardCount(2),
    );
    expect(isActive(store, BINGO)).toBe(false);
  });

  test("止まったルールの選択欄に、理由と「合わせる」ボタンが出る", () => {
    const store = gameWith();
    choose(store, BINGO);

    const html = ruleSelectorHtml(store);

    expect(html).toContain(ruleMessages.blocked);
    expect(html).toContain(ruleMessages.fit);
  });

  test("条件を満たしているルールには、「合わせる」ボタンを出さない", () => {
    const store = gameWith((status) => ({ ...status, core: { ...status.core, boardCount: 2 } }));
    choose(store, BINGO);

    expect(isActive(store, BINGO)).toBe(true);
    expect(ruleSelectorHtml(store)).not.toContain(ruleMessages.fit);
  });

  test("ルールを選んだだけでは、ほかの設定を書き換えない", () => {
    const store = gameWith();
    const before = currentStatus(store);

    choose(store, BINGO);

    const after = currentStatus(store);
    expect(after.core).toEqual({ ...before.core, ruleTag: tagOf(BINGO) });
    expect(after.sections).toEqual(before.sections);
  });

  test("「合わせる」を押すと、足りない条件だけが直り、ルールが有効になる", () => {
    const store = gameWith((status) => ({
      ...status,
      core: { ...status.core, boardSize: 8, seed: 1234 },
    }));
    choose(store, BINGO);
    const before = currentStatus(store);

    fit(store, BINGO);

    const after = currentStatus(store);
    expect(after.core.boardCount).toBe(2);
    expect(after.core).toEqual({ ...before.core, boardCount: 2 });
    expect(isActive(store, BINGO)).toBe(true);
  });

  test("「合わせる」は、盤面の配置と種の分け方も条件に合わせて直す", () => {
    const store = gameWith((status) => withLayoutMode(status, "random", builtinRegistry));
    choose(store, SHAPES);
    expect(availabilityOf(store, SHAPES)?.kind).toBe("blocked");

    fit(store, SHAPES);

    const { core } = currentStatus(store);
    expect(core.boardCount).toBe(2);
    expect(core.seedScope).toBe("per-board");
    expect(core.layoutTag).toBe(builtinRegistry.defaultLayout.tag);
    expect(core.boardSize).toBe(7);
    expect(isActive(store, SHAPES)).toBe(true);
    expect(core.layoutTag).not.toBe(tagOf(LAYOUT_RANDOM_RECTS_ID));
  });

  test("「合わせる」で直した複数の設定は、元に戻す 1 回で全部戻る", () => {
    const store = gameWith((status) => withLayoutMode(status, "random", builtinRegistry));
    choose(store, SHAPES);
    const before = currentStatus(store);

    fit(store, SHAPES);
    store.set(undoAtom);

    expect(currentStatus(store)).toEqual(before);
  });

  test("マス目の数の条件は、いちばん近い許される数に合わせる", () => {
    const store = gameWith((status) => ({
      ...status,
      core: { ...status.core, boardSize: 8 },
    }));
    choose(store, OTHELLO);
    expect(availabilityOf(store, OTHELLO)?.kind).toBe("blocked");

    fit(store, OTHELLO);

    expect(currentStatus(store).core.boardSize).toBe(7);
    expect(isActive(store, OTHELLO)).toBe(true);
  });

  test("チームの数の条件は、端末のチーム数を直す", () => {
    const store = gameWith((status) => ({ ...status, core: { ...status.core, boardCount: 2 } }));
    store.set(teamsCountAtom, 3);
    choose(store, BINGO);
    expect(availabilityOf(store, BINGO)?.kind).toBe("blocked");

    fit(store, BINGO);

    expect(store.get(teamsCountAtom)).toBe(2);
    expect(isActive(store, BINGO)).toBe(true);
    expect(currentStatus(store).core.boardCount).toBe(2);
  });

  test("ルールが使う機能 (塗り) をオフにすると、足りない機能として止まる", () => {
    const store = gameWith((status) => ({ ...status, core: { ...status.core, boardCount: 2 } }));
    choose(store, BINGO);
    store.set(togglePluginAtom, "fill");

    const availability = availabilityOf(store, BINGO);

    expect(availability?.kind).toBe("blocked");
    expect(availability?.kind === "blocked" && availability.reason.kind).toBe("missing-port");
    expect(isActive(store, BINGO)).toBe(false);
  });

  test("ルールを「なし」に戻すと、そのルールの道具と画面は出なくなる", () => {
    const store = gameWith((status) => ({
      ...status,
      core: { ...status.core, boardSize: 5 },
    }));
    choose(store, OTHELLO);
    expect(isActive(store, OTHELLO)).toBe(true);

    store.set(editStatusAtom, (status) => withRuleTag(status, 0));

    expect(isActive(store, OTHELLO)).toBe(false);
    expect(store.get(gameStatusAtom).core.ruleTag).toBe(0);
  });
});
