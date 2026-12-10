import { createQueryParamsAtoms } from "../../core/state/queryParams";
import { bindGameStatusAtom, bindLatticeResolver } from "../../core/state/gameStatus";
import type { GameStatus } from "../../core/state/status";
import { decodeLegacyJsonStatus, decodeStatus, encodeStatus } from "../../app/statusCodec";
import { defaultGameStatus, gameStatusCodec, latticeOf } from "../../app/codecRegistry";

// core は GameStatus の中身 (どんなプラグインがあるか) を知らないので、codec・変更種別は registry から渡す
export const { queryParamsAtom, undoAtom, redoAtom } = createQueryParamsAtoms<GameStatus>({
  defaultStatus: defaultGameStatus,
  decode: decodeStatus,
  decodeLegacy: decodeLegacyJsonStatus,
  encode: encodeStatus,
  changeKind: gameStatusCodec.changeKind,
  coalescingKeys: gameStatusCodec.coalescingKeys,
});

// プラグインの stateAtom は core の gameStatusAtom を通して URL の状態を読み書きする
bindGameStatusAtom(queryParamsAtom);
bindLatticeResolver(latticeOf);
