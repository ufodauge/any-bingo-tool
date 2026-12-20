import type { LocalStateDecl } from "@any-bingo/contract/state.ts";
import { cellTargetPrefsLocal, cellTargetPrefsOf } from "@any-bingo/rule-kit/cellTargets.ts";
import type { CellTargetPrefs } from "@any-bingo/rule-kit/cellTargets.ts";

export const NO_CHOSEN_ICON = 0;

const NO_DRAWS = 0;

export type IconPrefs = CellTargetPrefs & { readonly chosen: number; readonly draws: number };

const isChosen = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= NO_CHOSEN_ICON;

const isDraws = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= NO_DRAWS;

const fieldOf = (json: unknown, field: "chosen" | "draws"): unknown =>
  typeof json === "object" && json !== null ? (json as Record<string, unknown>)[field] : undefined;

const drawsOf = (json: unknown): number | undefined => {
  const draws = fieldOf(json, "draws");
  if (draws === undefined) return NO_DRAWS;
  return isDraws(draws) ? draws : undefined;
};

export const iconPrefsLocal: LocalStateDecl<IconPrefs> = {
  persistence: "session",
  empty: () => ({ ...cellTargetPrefsLocal.empty(), chosen: NO_CHOSEN_ICON, draws: NO_DRAWS }),
  accept: (json) => {
    const targets = cellTargetPrefsOf(json);
    const chosen = fieldOf(json, "chosen");
    const draws = drawsOf(json);
    return targets !== undefined && isChosen(chosen) && draws !== undefined
      ? { ...targets, chosen, draws }
      : undefined;
  },
};
