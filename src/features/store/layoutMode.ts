import { atom } from "jotai";

import { registryAtom } from "#/app/registry.ts";
import { gameStatusAtom } from "#/app/status.ts";
import { layoutModeOf, withLayoutMode } from "#/app/statusEdits.ts";

export const layoutModeAtom = atom(
  (get) => layoutModeOf(get(gameStatusAtom), get(registryAtom)),
  (get, set, mode: Parameters<typeof withLayoutMode>[1]) => {
    set(gameStatusAtom, withLayoutMode(get(gameStatusAtom), mode, get(registryAtom)));
  },
);
