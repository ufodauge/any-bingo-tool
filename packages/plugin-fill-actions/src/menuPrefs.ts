import type { LocalStateDecl } from "@any-bingo/contract/state.ts";
import {
  cellTargetPrefsLocal,
  cellTargetPrefsOf,
  type CellTargetPrefs,
} from "@any-bingo/rule-kit/cellTargets.ts";

export type MenuPrefs = CellTargetPrefs & { readonly color: number };

const isColor = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const colorOf = (json: unknown): unknown =>
  typeof json === "object" && json !== null ? (json as { color?: unknown }).color : undefined;

export const menuPrefsLocal: LocalStateDecl<MenuPrefs> = {
  persistence: "session",
  empty: () => ({ ...cellTargetPrefsLocal.empty(), color: 1 }),
  accept: (json) => {
    const targets = cellTargetPrefsOf(json);
    const color = colorOf(json);
    return targets !== undefined && isColor(color) ? { ...targets, color } : undefined;
  },
};
