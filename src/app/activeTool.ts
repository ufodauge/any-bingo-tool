import { createActiveToolAtom } from "#/core/tool/activeTool.ts";
import { browserLocalStorage } from "#/core/util/storage.ts";

export const activeToolAtom = createActiveToolAtom({
  key: "board:active-tool",
  backend: browserLocalStorage(),
});
