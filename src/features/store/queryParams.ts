import { defaultGameStatus, gameStatusCodec, latticeOf } from "#/app/codecRegistry.ts";
import { decodeStatus, encodeStatus } from "#/app/statusCodec.ts";
import { bindGameStatusAtom, bindLatticeResolver } from "#/core/state/gameStatus.ts";
import { createQueryParamsAtoms } from "#/core/state/queryParams.ts";
import type { GameStatus } from "#/core/state/status.ts";

export const { queryParamsAtom, undoAtom, redoAtom } = createQueryParamsAtoms<GameStatus>({
  defaultStatus: defaultGameStatus,
  decode: decodeStatus,
  encode: encodeStatus,
  changeKind: gameStatusCodec.changeKind,
  coalescingKeys: gameStatusCodec.coalescingKeys,
});

bindGameStatusAtom(queryParamsAtom);
bindLatticeResolver(latticeOf);
