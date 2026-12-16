import type { LocalStateDecl } from "@any-bingo/contract/state.ts";

export type PiecesLocal = { readonly icon: number; readonly color: number };

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const fieldOf = (json: unknown, name: string): unknown =>
  typeof json === "object" && json !== null && name in json
    ? (json as Record<string, unknown>)[name]
    : undefined;

export const piecesLocal: LocalStateDecl<PiecesLocal> = {
  persistence: "device",
  empty: () => ({ icon: 0, color: 0 }),
  accept: (json) => {
    const icon = fieldOf(json, "icon");
    const color = fieldOf(json, "color");
    return isCount(icon) && isCount(color) ? { icon, color } : undefined;
  },
};
