import { atom, type Getter, type Setter } from "jotai";

import { gameStatusAtom } from "./gameStatus";
import type { CoreStatus } from "./status";

const writeCoreField =
  <K extends keyof CoreStatus>(key: K) =>
  (get: Getter, set: Setter, value: CoreStatus[K]): void => {
    const status = structuredClone(get(gameStatusAtom));
    status.core[key] = value;
    set(gameStatusAtom, status);
  };

export const boardSizeAtom = atom(
  (get) => get(gameStatusAtom).core.boardSize,
  writeCoreField("boardSize"),
);

export const allowSameElementOccurrenceAtom = atom(
  (get) => get(gameStatusAtom).core.allowSameElementOccurrence,
  writeCoreField("allowSameElementOccurrence"),
);

export const paletteAtom = atom((get) => get(gameStatusAtom).core.palette);
