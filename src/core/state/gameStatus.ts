import type { Lattice } from "@any-bingo/contract/topology/topology.ts";
import { atom, type WritableAtom } from "jotai";
import { selectAtom } from "jotai/utils";

import type { GameStatus } from "#/core/state/status.ts";

type GameStatusSource = WritableAtom<GameStatus, [GameStatus], void>;

let source: GameStatusSource | undefined;

export const bindGameStatusAtom = (target: GameStatusSource): void => {
  source = target;
};

const requireSource = (): GameStatusSource => {
  if (source === undefined) {
    throw new Error("gameStatusAtom is not bound. Import features/store/queryParams first.");
  }
  return source;
};

export const gameStatusAtom = atom(
  (get) => get(requireSource()),
  (_get, set, status: GameStatus) => set(requireSource(), status),
);

let latticeOf: ((status: GameStatus) => Lattice) | undefined;

export const bindLatticeResolver = (resolver: (status: GameStatus) => Lattice): void => {
  latticeOf = resolver;
};

const squareLatticeOf = ({ core }: GameStatus): Lattice => ({
  width: core.boardSize,
  height: core.boardSize,
});

const rawLatticeAtom = atom((get) => (latticeOf ?? squareLatticeOf)(get(gameStatusAtom)));

export const latticeAtom = selectAtom(
  rawLatticeAtom,
  (lattice) => lattice,
  (a, b) => a.width === b.width && a.height === b.height,
);
