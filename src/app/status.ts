import type { GameStatus } from "@any-bingo/engine/status.ts";
import { atom } from "jotai";

import { defaultGameStatus, statusCodec } from "#/app/statusCodec.ts";
import { createQueryParamsAtoms } from "#/core/state/queryParams.ts";

export const {
  queryParamsAtom: gameStatusAtom,
  undoAtom,
  redoAtom,
} = createQueryParamsAtoms<GameStatus>({
  defaultStatus: defaultGameStatus,
  decode: statusCodec.decodeFromBase64Url,
  encode: statusCodec.encodeToBase64Url,
  changeKind: statusCodec.changeKind,
  coalescingKeys: statusCodec.coalescingKeys,
});

export const editStatusAtom = atom(
  null,
  (get, set, edit: (status: GameStatus) => GameStatus): void => {
    set(gameStatusAtom, edit(get(gameStatusAtom)));
  },
);
