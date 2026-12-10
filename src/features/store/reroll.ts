import { atom } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { resolveLayout } from "../../app/codecRegistry";
import { codecPluginsAtom } from "../../app/externalPluginAtoms";
import { runInTransaction } from "../../core/state/queryParams";
import { resetSections, type ResetEvent } from "../../core/state/transitions";
import { boardCountAtom } from "./boardCount";
import { queryParamsAtom } from "./queryParams";
import type { SeedScope } from "./schemas";
import { getRandomSeedNumber, seedScopeAtom, setBoardSeedAtom } from "./seed";

export const resetByEventAtom = atom(null, (get, set, event: ResetEvent) => {
  set(queryParamsAtom, resetSections(get(queryParamsAtom), event, get(codecPluginsAtom)));
});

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

export const useSetSeedScope = () =>
  useAtomCallback(
    useCallback(
      (get, set, scope: SeedScope) =>
        runInTransaction(() => {
          set(seedScopeAtom, scope);
          const layoutSeedDependent = resolveLayout(get(queryParamsAtom)).layout.seedDependent;
          const boardIndexesAfterFirst = Array.from(
            { length: Math.max(get(boardCountAtom) - 1, 0) },
            (_, i) => i + 1,
          );
          for (const boardIndex of boardIndexesAfterFirst) {
            set(resetByEventAtom, { kind: "reseed", boardIndex, layoutSeedDependent });
          }
        }),
      [],
    ),
  );
