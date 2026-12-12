import type { GameStatus } from "#/core/state/status.ts";
import { gameStatusCodec } from "#/app/codecRegistry.ts";

export const decodeStatus = (raw: string): GameStatus => gameStatusCodec.decodeFromBase64Url(raw);

export const encodeStatus = (status: GameStatus): string =>
  gameStatusCodec.encodeToBase64Url(status);
