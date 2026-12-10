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

export const decodeStatus = (raw: string): GameStatus =>
  decodeStatusBytes(Uint8Array.fromBase64(raw, { alphabet: "base64url" }));

export const decodeLegacyJsonStatus = (raw: string): GameStatus =>
  migrateLegacy(parseLegacyJson(raw));

export const encodeStatus = (status: GameStatus): string =>
  gameStatusCodec.encodeToBase64Url(status);
