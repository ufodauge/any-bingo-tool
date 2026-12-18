import type { Condition } from "@any-bingo/contract/condition.ts";
import type { ProviderFacts } from "@any-bingo/contract/plugin.ts";
import { isUnitCellBoard } from "@any-bingo/contract/ports/board.ts";

export type Remedy =
  | { readonly kind: "set-board-count"; readonly count: 1 | 2 }
  | { readonly kind: "set-board-size"; readonly size: number }
  | { readonly kind: "set-team-count"; readonly count: number }
  | { readonly kind: "use-default-layout" }
  | { readonly kind: "use-per-board-seed" }
  | { readonly kind: "use-empty-contents" };

export const isSatisfied = (condition: Condition, { boards, teams }: ProviderFacts): boolean => {
  switch (condition.kind) {
    case "board-count":
      return boards.boards.length === condition.equals;
    case "board-size":
      return condition.oneOf.includes(boards.size);
    case "board-size-at-least":
      return boards.size >= condition.min;
    case "unit-cells":
      return boards.boards.every(isUnitCellBoard);
    case "team-count":
      return teams.teamCount === condition.equals;
    case "per-board-seed":
      return boards.perBoardSeed;
    case "empty-contents":
      return boards.contents === "empty";
  }
};

export const unmetConditions = (
  conditions: readonly Condition[],
  facts: ProviderFacts,
): readonly Condition[] => conditions.filter((condition) => !isSatisfied(condition, facts));

const nearestTo = (target: number, candidates: readonly number[]): number | undefined =>
  candidates.toSorted((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)[0];

export const remedyFor = (condition: Condition, { boards }: ProviderFacts): Remedy => {
  switch (condition.kind) {
    case "board-count":
      return { kind: "set-board-count", count: condition.equals };
    case "board-size":
      return {
        kind: "set-board-size",
        size: nearestTo(boards.size, condition.oneOf) ?? boards.size,
      };
    case "board-size-at-least":
      return { kind: "set-board-size", size: Math.max(boards.size, condition.min) };
    case "unit-cells":
      return { kind: "use-default-layout" };
    case "team-count":
      return { kind: "set-team-count", count: condition.equals };
    case "per-board-seed":
      return { kind: "use-per-board-seed" };
    case "empty-contents":
      return { kind: "use-empty-contents" };
  }
};

export const remediesFor = (
  conditions: readonly Condition[],
  facts: ProviderFacts,
): readonly Remedy[] => unmetConditions(conditions, facts).map((c) => remedyFor(c, facts));
