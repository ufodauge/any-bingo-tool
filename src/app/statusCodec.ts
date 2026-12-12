import { gameStatusCodec } from "#/app/codecRegistry.ts";
import type { GameStatus } from "#/core/state/status.ts";

export const decodeStatus = (raw: string): GameStatus => gameStatusCodec.decodeFromBase64Url(raw);

export const encodeStatus = (status: GameStatus): string =>
  gameStatusCodec.encodeToBase64Url(status);
