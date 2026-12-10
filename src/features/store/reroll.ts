import { atom } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { codecPlugins, resolveLayout } from "../../app/codecRegistry";
import { runInTransaction } from "../../core/state/queryParams";
import { resetSections, type ResetEvent } from "../../core/state/transitions";
import { boardCountAtom } from "./boardCount";
import { queryParamsAtom } from "./queryParams";
import type { SeedScope } from "./schemas";
import { getRandomSeedNumber, seedScopeAtom, setBoardSeedAtom } from "./seed";

/**
 * イベントに応じて、各状態が宣言した scope にもとづきリセットする。
 * どの機能の状態を消すかはここでは名指しせず、core の resetSections が scope を見て決める
 */
export const resetByEventAtom = atom(null, (get, set, event: ResetEvent) => {
  set(queryParamsAtom, resetSections(get(queryParamsAtom), event, codecPlugins));
});

/** boardIndex を省くと共通シードを変え、全ボードが対象になる */
export const useRerollSeed = () =>
  useAtomCallback(
    useCallback(
      (get, set, boardIndex?: number) =>
        runInTransaction(() => {
          set(setBoardSeedAtom, { boardIndex: boardIndex ?? 0, seed: getRandomSeedNumber() });
          set(resetByEventAtom, {
            kind: "reseed",
            boardIndex,
            layoutSeedDependent: resolveLayout(get(queryParamsAtom)).layout.seedDependent,
          });
        }),
      [],
    ),
  );

// 切り替えると 2 枚目以降の中身が変わるので、シード変更と同じ扱いでリセットする
export const useSetSeedScope = () =>
  useAtomCallback(
    useCallback(
      (get, set, scope: SeedScope) =>
        runInTransaction(() => {
          set(seedScopeAtom, scope);
          const layoutSeedDependent = resolveLayout(get(queryParamsAtom)).layout.seedDependent;
          for (let i = 1; i < get(boardCountAtom); i++) {
            set(resetByEventAtom, { kind: "reseed", boardIndex: i, layoutSeedDependent });
          }
        }),
      [],
    ),
  );
