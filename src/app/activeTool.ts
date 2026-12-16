import { resolveTool, selectedToolIdOf, type ToolEntry } from "@any-bingo/engine/tools.ts";
import { atom } from "jotai";

import { resolutionAtom, toolEntriesAtom } from "#/app/scope.ts";
import { createActiveToolAtom } from "#/core/tool/activeTool.ts";
import { browserLocalStorage } from "#/core/util/storage.ts";

export const activeToolSelectionAtom = createActiveToolAtom({
  key: "board:active-tool-selection",
  backend: browserLocalStorage(),
});

export const activeToolAtom = atom((get): ToolEntry | undefined => {
  const { ruleId } = get(resolutionAtom).slots;
  return resolveTool(get(toolEntriesAtom), selectedToolIdOf(get(activeToolSelectionAtom), ruleId));
});

export const selectToolAtom = atom(null, (get, set, toolId: string | undefined): void => {
  const { ruleId } = get(resolutionAtom).slots;
  set(activeToolSelectionAtom, toolId === undefined ? undefined : { ruleId, toolId });
});
