import { erasePlugin } from "@any-bingo/contract/plugin.ts";
import { expect, test } from "vite-plus/test";

import { fillPlugin } from "#/plugin.ts";

test("塗りは型を消した一覧に入る", () => {
  expect(erasePlugin(fillPlugin).id).toBe("fill");
});
