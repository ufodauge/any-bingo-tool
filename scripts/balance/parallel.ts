import { Worker } from "node:worker_threads";

import type { GameResult, GameSetup } from "#/game.ts";

/**
 * @example slicesOf([1, 2, 3, 4, 5], 2) // => [[1, 2, 3], [4, 5]]
 */
export const slicesOf = <T>(items: readonly T[], count: number): T[][] => {
  const size = Math.ceil(items.length / count);
  return Array.from({ length: count }, (_, i) => items.slice(i * size, (i + 1) * size)).filter(
    (slice) => slice.length > 0,
  );
};

const playInWorker = (setups: readonly GameSetup[], snapshotRound: number): Promise<GameResult[]> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), {
      workerData: { setups, snapshotRound },
    });
    worker.once("message", resolve);
    worker.once("error", reject);
  });

export const playGames = async (
  setups: readonly GameSetup[],
  snapshotRound: number,
  workers: number,
): Promise<GameResult[]> =>
  (
    await Promise.all(slicesOf(setups, workers).map((slice) => playInWorker(slice, snapshotRound)))
  ).flat();
