import type { LocalStateDecl } from "@any-bingo/contract/state.ts";

export type ReplaceContentLocal = { readonly filter: string };

const filterOf = (json: unknown): unknown =>
  typeof json === "object" && json !== null && "filter" in json ? json.filter : undefined;

export const replaceContentLocal: LocalStateDecl<ReplaceContentLocal> = {
  persistence: "session",
  empty: () => ({ filter: "" }),
  accept: (json) => {
    const filter = filterOf(json);
    return typeof filter === "string" ? { filter } : undefined;
  },
};
