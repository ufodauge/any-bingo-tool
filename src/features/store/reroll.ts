import { atom } from "jotai";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { resolveLayout } from "#/app/codecRegistry.ts";
import { codecPluginsAtom } from "#/app/externalPluginAtoms.ts";
import { runInTransaction } from "#/core/state/queryParams.ts";
import { resetSections, type ResetEvent } from "#/core/state/transitions.ts";
import { boardCountAtom } from "#/features/store/boardCount.ts";
import { queryParamsAtom } from "#/features/store/queryParams.ts";
import type { SeedScope } from "#/features/store/schemas.ts";
import { getRandomSeedNumber, seedScopeAtom, setBoardSeedAtom } from "#/features/store/seed.ts";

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
