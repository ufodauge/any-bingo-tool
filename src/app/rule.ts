import { atom } from "jotai";

import { activeToolSelectionAtom } from "#/app/activeTool.ts";
import { editStatusAtom } from "#/app/status.ts";
import { withRuleTag } from "#/app/statusEdits.ts";

export const chooseRuleAtom = atom(null, (_get, set, ruleTag: number): void => {
  set(editStatusAtom, (status) => withRuleTag(status, ruleTag));
  set(activeToolSelectionAtom, undefined);
});
