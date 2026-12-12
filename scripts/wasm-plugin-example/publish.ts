import { cpSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const builtPath = fileURLToPath(
  new URL(
    "../../wasm-plugins/example/_build/wasm/release/build/example-plugin.wasm",
    import.meta.url,
  ),
);
const publishedPath = fileURLToPath(new URL("../../public/plugins/example.wasm", import.meta.url));

mkdirSync(dirname(publishedPath), { recursive: true });
cpSync(builtPath, publishedPath);
