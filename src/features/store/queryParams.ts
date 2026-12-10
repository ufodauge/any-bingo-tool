import { createQueryParamsAtoms } from "../../core/state/queryParams";
import { bindGameStatusAtom, bindLatticeResolver } from "../../core/state/gameStatus";
import type { GameStatus } from "../../core/state/status";
import { decodeLegacyJsonStatus, decodeStatus, encodeStatus } from "../../app/statusCodec";
import { defaultGameStatus, gameStatusCodec, latticeOf } from "../../app/codecRegistry";

export const { queryParamsAtom, undoAtom, redoAtom } = createQueryParamsAtoms<GameStatus>({
  defaultStatus: defaultGameStatus,
  decode: decodeStatus,
  decodeLegacy: decodeLegacyJsonStatus,
  encode: encodeStatus,
  changeKind: gameStatusCodec.changeKind,
  coalescingKeys: gameStatusCodec.coalescingKeys,
});

bindGameStatusAtom(queryParamsAtom);
bindLatticeResolver(latticeOf);
