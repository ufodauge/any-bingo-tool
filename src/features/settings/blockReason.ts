import type { Condition } from "@any-bingo/contract/condition.ts";
import type { BlockReason } from "@any-bingo/engine/enabling.ts";

import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const conditionLabelOf = (condition: Condition): string => {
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
    case "empty-contents":
      return ruleMessages.conditions.emptyContents;
  }
};

export const blockReasonLabelOf = (reason: BlockReason): string => {
  switch (reason.kind) {
    case "missing-port":
      return settingsMessages.requirements.needs([ruleMessages.missingPort(reason.port)]);
    case "unmet-conditions":
      return reason.conditions.map(conditionLabelOf).join(", ");
  }
};
