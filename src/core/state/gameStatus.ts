import { atom, type WritableAtom } from "jotai";
import { selectAtom } from "jotai/utils";

import type { Lattice } from "../topology/topology.ts";
import type { GameStatus } from "./status.ts";

// プラグインの stateAtom は GameStatus を読み書きするが、URL を読み書きする atom は
// registry (= プラグインの一覧) から codec を作ったあとでないと作れない。
// 定義の順序が循環しないよう、プラグインが触るのはこの転送用の atom で、実体は起動時に 1 度だけ結ぶ
let source: WritableAtom<GameStatus, [GameStatus], void> | undefined;

export const bindGameStatusAtom = (target: WritableAtom<GameStatus, [GameStatus], void>): void => {
  source = target;
};

const requireSource = (): WritableAtom<GameStatus, [GameStatus], void> => {
  if (source === undefined) {
    throw new Error("gameStatusAtom is not bound. Import features/store/queryParams first.");
  }
  return source;
};

export const gameStatusAtom = atom(
  (get) => get(requireSource()),
  (_get, set, status: GameStatus) => set(requireSource(), status),
);

// 格子の大きさは有効なレイアウトプラグイン (外形 mask なら幅・高さの状態) が決めるので、
// core は registry を import できない代わりに、起動時に 1 度だけ求め方を結ぶ
let latticeOf: ((status: GameStatus) => Lattice) | undefined;

export const bindLatticeResolver = (resolver: (status: GameStatus) => Lattice): void => {
  latticeOf = resolver;
};

const squareLatticeOf = ({ core }: GameStatus): Lattice => ({
  width: core.boardSize,
  height: core.boardSize,
});

const rawLatticeAtom = atom((get) => (latticeOf ?? squareLatticeOf)(get(gameStatusAtom)));

/** いまの格子 (幅と高さは別々になりうる)。結ばれていなければ boardSize x boardSize の正方格子 */
export const latticeAtom = selectAtom(
  rawLatticeAtom,
  (lattice) => lattice,
  (a, b) => a.width === b.width && a.height === b.height,
);
