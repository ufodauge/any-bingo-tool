import * as vb from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { decodeFromBase64Url } from "../../../core/state/legacy/gameStatusCodec";
import {
  legacyGameStatusSchema as gameStatusSchema,
  type LegacyGameStatus as GameStatus,
} from "../../../core/state/legacy/schema";
import expected from "./golden/legacyUrls.json";
import { legacyFixtures } from "./legacyFixtures";

// 旧 URL を旧形式の GameStatus として復元する (本番の読み込みはこのあと migrateLegacy が v4 へ変換する)。
// migrateLegacy の入力になるので、ここの期待値は変えない
const load = (kind: "binary" | "json", raw: string): GameStatus =>
  kind === "binary"
    ? vb.parse(gameStatusSchema, decodeFromBase64Url(raw))
    : vb.parse(
        gameStatusSchema,
        JSON.parse(new TextDecoder().decode(Uint8Array.fromBase64(raw, { alphabet: "base64" }))),
      );

describe("旧 URL の読み込み", () => {
  test("fixture と期待値の組が一致する", () => {
    expect(Object.keys(expected).toSorted()).toEqual(legacyFixtures.map((f) => f.name).toSorted());
  });

  test.each(legacyFixtures.map((f) => [f.name, f] as const))("%s", (name, fixture) => {
    expect(load(fixture.kind, fixture.raw)).toEqual((expected as Record<string, unknown>)[name]);
  });
});
