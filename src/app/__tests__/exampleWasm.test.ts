import { expect, test } from "vite-plus/test";

import { readExampleWasm } from "#scripts/wasm-plugin-example/exampleWasm.ts";

const exportedNames = (kind: WebAssembly.ImportExportKind) =>
  WebAssembly.Module.exports(new WebAssembly.Module(readExampleWasm() as BufferSource))
    .filter((entry) => entry.kind === kind)
    .map((entry) => entry.name)
    .toSorted();

test("example.wasm は import を持たない", () => {
  expect(
    WebAssembly.Module.imports(new WebAssembly.Module(readExampleWasm() as BufferSource)),
  ).toEqual([]);
});

test("example.wasm は memory と ABI v1 の関数を export する", () => {
  expect(exportedNames("memory")).toEqual(["memory"]);
  expect(exportedNames("function")).toEqual(
    [
      "abi_version",
      "decorate",
      "label_len",
      "label_ptr",
      "on_tile",
      "scope",
      "state_capacity",
      "state_ptr",
      "tag",
    ].toSorted(),
  );
});
