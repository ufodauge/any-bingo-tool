import type { LocalStateDecl } from "@any-bingo/contract/state.ts";

import type { CellTarget } from "#/cellActions.ts";

export type MenuPrefs = {
  readonly target: CellTarget;
  readonly overwrite: boolean;
  readonly color: number;
  readonly count: number;
};

export const CELL_TARGETS: readonly CellTarget[] = ["self", "neighbors", "random"];

const isCellTarget = (value: unknown): value is CellTarget =>
  CELL_TARGETS.some((target) => target === value);

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1;

const isColor = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const fieldsOf = (json: unknown): Partial<Record<keyof MenuPrefs, unknown>> =>
  typeof json === "object" && json !== null ? json : {};

export const menuPrefsLocal: LocalStateDecl<MenuPrefs> = {
  persistence: "session",
  empty: () => ({ target: "self", overwrite: false, color: 1, count: 1 }),
  accept: (json) => {
    const { target, overwrite, color, count } = fieldsOf(json);
    return isCellTarget(target) &&
      typeof overwrite === "boolean" &&
      isColor(color) &&
      isCount(count)
      ? { target, overwrite, color, count }
      : undefined;
  },
};
