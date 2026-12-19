import { parentPort, workerData } from "node:worker_threads";

import { playGame, type GameSetup } from "#/game.ts";

const { setups, snapshotRound } = workerData as {
  setups: readonly GameSetup[];
  snapshotRound: number;
};

parentPort?.postMessage(setups.map((setup) => playGame(setup, snapshotRound)));
