// 旧形式の `?game-status=` (JSON を base64 にしたもの) の読み込み
// 標準の base64 は `+` が URL でスペースに壊されて届くことがあるので、スペースを `+` に戻す方式も試す
import * as vb from "valibot";

import { legacyGameStatusSchema, type LegacyGameStatus } from "./schema.ts";

const decoder = new TextDecoder();

const decodeBytes = (raw: string): Uint8Array => {
  const candidates = raw.includes(" ") ? [raw.replaceAll(" ", "+")] : [raw];

  const attempts: Array<() => Uint8Array> = candidates.flatMap((candidate) => [
    () => Uint8Array.fromBase64(candidate, { alphabet: "base64url" }),
    () => Uint8Array.fromBase64(candidate, { alphabet: "base64" }),
  ]);

  for (const attempt of attempts) {
    try {
      return attempt();
    } catch {
      // 次の方式を試す
    }
  }

  throw new Error(`Failed to decode game-status base64: ${raw}`);
};

/** 不正なら throw */
export const parseLegacyJson = (raw: string): LegacyGameStatus =>
  vb.parse(legacyGameStatusSchema, JSON.parse(decoder.decode(decodeBytes(raw))));
