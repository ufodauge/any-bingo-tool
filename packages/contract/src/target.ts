import type { EdgeId, TileKey } from "#/topology/topology.ts";

export type Target =
  | { readonly kind: "tile"; readonly boardIndex: number; readonly key: TileKey }
  | { readonly kind: "edge"; readonly boardIndex: number; readonly edge: EdgeId }
  | { readonly kind: "unit"; readonly boardIndex: number; readonly unit: number }
  | {
      readonly kind: "badge";
      readonly boardIndex: number;
      readonly key: TileKey;
      readonly badgeId: string;
    };

export type TargetKind = Target["kind"];

export type TargetOf<K extends TargetKind> = Extract<Target, { readonly kind: K }>;
