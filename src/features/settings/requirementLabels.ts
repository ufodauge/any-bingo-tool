import type { Condition } from "@any-bingo/contract/condition.ts";

import { ruleMessages } from "#/messages/rules.ts";

export const conditionStepOf = (condition: Condition): string => {
  switch (condition.kind) {
    case "board-count":
      return ruleMessages.conditions.boardCount(condition.equals);
    case "board-size":
      return ruleMessages.conditions.boardSize(condition.oneOf);
    case "board-size-at-least":
      return ruleMessages.conditions.boardSizeAtLeast(condition.min);
    case "unit-cells":
      return ruleMessages.conditions.unitCells;
    case "team-count":
      return ruleMessages.conditions.teamCount(condition.equals);
    case "per-board-seed":
      return ruleMessages.conditions.perBoardSeed;
  }
};
