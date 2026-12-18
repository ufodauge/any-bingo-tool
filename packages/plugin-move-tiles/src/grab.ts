import type { LocalStateDecl } from "@any-bingo/contract/state.ts";
import type { TileKey } from "@any-bingo/contract/topology/topology.ts";

export type GrabbedTile = { readonly boardIndex: number; readonly key: TileKey };

export type MoveTilesLocal = { readonly grab: GrabbedTile | null };

const isIndex = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const grabOf = (json: unknown): GrabbedTile | null | undefined => {
  if (json === null) return null;
  if (typeof json !== "object") return undefined;
  const { boardIndex, key } = json as Record<string, unknown>;
  return isIndex(boardIndex) && isIndex(key) ? { boardIndex, key } : undefined;
};

export const moveTilesLocal: LocalStateDecl<MoveTilesLocal> = {
  persistence: "session",
  empty: () => ({ grab: null }),
  accept: (json) => {
    if (typeof json !== "object" || json === null) return undefined;
    const grab = grabOf((json as Record<string, unknown>).grab);
    return grab === undefined ? undefined : { grab };
  },
};
