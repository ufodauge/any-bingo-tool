import type { ColorRef } from "#/color.ts";
import type { IconName } from "#/icon.ts";

export type DiagramCell = "filled" | "vacant" | "any";

export type DocDiagram = {
  readonly label: string;
  readonly columns: number;
  readonly cells: readonly DiagramCell[];
  readonly tint?: ColorRef;
};

export type DocItem = {
  readonly text: string;
  readonly icon?: IconName;
  readonly tint?: ColorRef;
};

export type DocCell =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "diagram"; readonly diagram: DocDiagram };

export type DocBlock =
  | {
      readonly kind: "heading";
      readonly level: 1 | 2;
      readonly text: string;
      readonly icon?: IconName;
    }
  | { readonly kind: "paragraph"; readonly text: string }
  | {
      readonly kind: "list";
      readonly ordered: boolean;
      readonly items: readonly DocItem[];
      readonly current?: number;
    }
  | {
      readonly kind: "table";
      readonly header: readonly string[];
      readonly rows: readonly (readonly DocCell[])[];
    }
  | { readonly kind: "diagram"; readonly diagram: DocDiagram };
