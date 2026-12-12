import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { buildExampleWasm } from "#scripts/wasm-plugin-example/module.ts";

const outputPath = fileURLToPath(new URL("../../public/plugins/example.wasm", import.meta.url));

mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, buildExampleWasm());
