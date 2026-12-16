import type { SeedScope } from "@any-bingo/engine/status.ts";
import { useAtomCallback } from "jotai/utils";
import { useCallback } from "react";

import { registryAtom } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { withRerolledSeed, withSeedScope } from "#/app/statusEdits.ts";

export const useRerollSeed = () =>
  useAtomCallback(
    useCallback((get, set, boardIndex?: number) => {
      set(gameStatusAtom, withRerolledSeed(get(gameStatusAtom), get(registryAtom), boardIndex));
    }, []),
  );

export const useSetSeedScope = () =>
  useAtomCallback(
    useCallback((get, set, scope: SeedScope) => {
      set(gameStatusAtom, withSeedScope(get(gameStatusAtom), scope, get(registryAtom)));
    }, []),
  );
