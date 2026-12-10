// URL (`?s=` / `?game-status=`) と GameStatus の変換。書き込みは常に v4、読み込みは v1〜v4 と JSON
// node から直接読み込まれる (scripts/game-status-binary) ので import には拡張子を付ける
import * as vb from "valibot";

import { FORMAT_VERSION } from "../core/state/codec.ts";
import { decode as decodeLegacyBinary } from "../core/state/legacy/gameStatusCodec.ts";
import { parseLegacyJson } from "../core/state/legacy/json.ts";
import { legacyGameStatusSchema } from "../core/state/legacy/schema.ts";
import type { GameStatus } from "../core/state/status.ts";
import { migrateLegacy } from "./migrateLegacy.ts";
import { gameStatusCodec } from "./codecRegistry.ts";

export const decodeStatusBytes = (bytes: Uint8Array): GameStatus =>
  bytes[0] === FORMAT_VERSION
    ? gameStatusCodec.decode(bytes)
    : migrateLegacy(vb.parse(legacyGameStatusSchema, decodeLegacyBinary(bytes)));

/** `?s=` の値 (base64url) から状態へ。不正なら throw */
export const decodeStatus = (raw: string): GameStatus =>
  decodeStatusBytes(Uint8Array.fromBase64(raw, { alphabet: "base64url" }));

/** 旧形式 `?game-status=` の値から状態へ。不正なら throw */
export const decodeLegacyJsonStatus = (raw: string): GameStatus =>
  migrateLegacy(parseLegacyJson(raw));

/** 状態から `?s=` の値へ。表現できなければ throw */
export const encodeStatus = (status: GameStatus): string =>
  gameStatusCodec.encodeToBase64Url(status);
