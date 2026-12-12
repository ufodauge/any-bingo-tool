import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { expect, test } from "vite-plus/test";

import { buildExampleWasm } from "#scripts/wasm-plugin-example/module.ts";

test("public/plugins/example.wasm は build.ts が作る byte と同じ", () => {
  const published = readFileSync(
    fileURLToPath(new URL("../../public/plugins/example.wasm", import.meta.url)),
  );
  expect(Array.from(published)).toEqual(Array.from(buildExampleWasm()));
});
