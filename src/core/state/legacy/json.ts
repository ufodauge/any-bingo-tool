// 旧形式の `?game-status=` (JSON を base64 にしたもの) の読み込み
// 標準の base64 は `+` が URL でスペースに壊されて届くことがあるので、スペースを `+` に戻す方式も試す
import * as vb from "valibot";

import { legacyGameStatusSchema, type LegacyGameStatus } from "#/core/state/legacy/schema.ts";

const decoder = new TextDecoder();

const tryDecodeBase64 = (raw: string, alphabet: "base64" | "base64url"): Uint8Array | undefined => {
  try {
    return Uint8Array.fromBase64(raw, { alphabet });
  } catch {
    return undefined;
  }
};

const decodeBytes = (raw: string): Uint8Array => {
  const restored = raw.replaceAll(" ", "+");
  const bytes = tryDecodeBase64(restored, "base64url") ?? tryDecodeBase64(restored, "base64");
  if (bytes === undefined) {
    throw new Error(`Failed to decode game-status base64: ${raw}`);
  }
  return bytes;
};

export const parseLegacyJson = (raw: string): LegacyGameStatus =>
  vb.parse(legacyGameStatusSchema, JSON.parse(decoder.decode(decodeBytes(raw))));
