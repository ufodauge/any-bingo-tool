import { createQueryParamsAtoms } from "#/core/state/queryParams.ts";
import { bindGameStatusAtom, bindLatticeResolver } from "#/core/state/gameStatus.ts";
import type { GameStatus } from "#/core/state/status.ts";
import { decodeStatus, encodeStatus } from "#/app/statusCodec.ts";
import { defaultGameStatus, gameStatusCodec, latticeOf } from "#/app/codecRegistry.ts";

export const { queryParamsAtom, undoAtom, redoAtom } = createQueryParamsAtoms<GameStatus>({
  defaultStatus: defaultGameStatus,
  decode: decodeStatus,
  encode: encodeStatus,
  changeKind: gameStatusCodec.changeKind,
  coalescingKeys: gameStatusCodec.coalescingKeys,
});

bindGameStatusAtom(queryParamsAtom);
bindLatticeResolver(latticeOf);
