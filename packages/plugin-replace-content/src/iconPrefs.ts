import type { LocalStateDecl } from "@any-bingo/contract/state.ts";
import { cellTargetPrefsLocal, cellTargetPrefsOf } from "@any-bingo/rule-kit/cellTargets.ts";
import type { CellTargetPrefs } from "@any-bingo/rule-kit/cellTargets.ts";

export const NO_CHOSEN_ICON = 0;

export type IconPrefs = CellTargetPrefs & { readonly chosen: number };

const isChosen = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= NO_CHOSEN_ICON;

const chosenOf = (json: unknown): unknown =>
  typeof json === "object" && json !== null ? (json as { chosen?: unknown }).chosen : undefined;

export const iconPrefsLocal: LocalStateDecl<IconPrefs> = {
  persistence: "session",
  empty: () => ({ ...cellTargetPrefsLocal.empty(), chosen: NO_CHOSEN_ICON }),
  accept: (json) => {
    const targets = cellTargetPrefsOf(json);
    const chosen = chosenOf(json);
    return targets !== undefined && isChosen(chosen) ? { ...targets, chosen } : undefined;
  },
};
