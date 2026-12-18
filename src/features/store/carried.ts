import { atom } from "jotai";

import { gameStatusAtom } from "#/app/status.ts";
import { withCarried } from "#/app/statusEdits.ts";

export const keptTagsAtom = atom((get) => get(gameStatusAtom).core.keptTags);

export const setCarriedAtom = atom(
  null,
  (get, set, { tag, carried }: { tag: number; carried: boolean }): void => {
    set(gameStatusAtom, withCarried(get(gameStatusAtom), tag, carried));
  },
);
