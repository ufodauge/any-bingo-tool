import { atom } from "jotai";

import { gameStatusAtom } from "#/app/status.ts";
import { withContents } from "#/app/statusEdits.ts";

export const emptyContentsAtom = atom(
  (get) => get(gameStatusAtom).core.contents === "empty",
  (get, set, isEmpty: boolean) => {
    set(gameStatusAtom, withContents(get(gameStatusAtom), isEmpty ? "empty" : "seeded"));
  },
);
