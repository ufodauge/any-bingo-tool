import * as vb from "valibot";
import { describe, expect, test } from "vite-plus/test";

import { decodeFromBase64Url } from "#/core/state/legacy/gameStatusCodec.ts";
import {
  legacyGameStatusSchema as gameStatusSchema,
  type LegacyGameStatus as GameStatus,
} from "#/core/state/legacy/schema.ts";
import expected from "#/features/store/__tests__/golden/legacyUrls.json";
import { legacyFixtures } from "#/features/store/__tests__/legacyFixtures.ts";

const loadAsLegacyStatus = (kind: "binary" | "json", raw: string): GameStatus =>
  kind === "binary"
    ? vb.parse(gameStatusSchema, decodeFromBase64Url(raw))
    : vb.parse(
        gameStatusSchema,
        JSON.parse(new TextDecoder().decode(Uint8Array.fromBase64(raw, { alphabet: "base64" }))),
      );

describe("旧 URL を旧形式の GameStatus として読み込む (migrateLegacy の入力なので期待値は変えない)", () => {
  test("fixture と期待値の組が一致する", () => {
    expect(Object.keys(expected).toSorted()).toEqual(legacyFixtures.map((f) => f.name).toSorted());
  });

  test.each(legacyFixtures.map((f) => [f.name, f] as const))("%s", (name, fixture) => {
    expect(loadAsLegacyStatus(fixture.kind, fixture.raw)).toEqual(
      (expected as Record<string, unknown>)[name],
    );
  });
});
