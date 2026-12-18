export type Condition =
  | { readonly kind: "board-count"; readonly equals: 1 | 2 }
  | { readonly kind: "board-size"; readonly oneOf: readonly number[] }
  | { readonly kind: "board-size-at-least"; readonly min: number }
  | { readonly kind: "unit-cells" }
  | { readonly kind: "team-count"; readonly equals: number }
  | { readonly kind: "per-board-seed" }
  | { readonly kind: "empty-contents" };

export type ConditionKind = Condition["kind"];
