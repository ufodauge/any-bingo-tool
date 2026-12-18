import type { Condition } from "@any-bingo/contract/condition.ts";
import { isMet, type Requirement } from "@any-bingo/engine/requirements.ts";

import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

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
    case "empty-contents":
      return ruleMessages.conditions.emptyContents;
  }
};

export const requirementStepsOf = (requirement: Requirement): readonly string[] => [
  ...requirement.plugins.map(({ label }) => ruleMessages.turnOn(label)),
  ...requirement.fixes.map(({ condition }) => conditionStepOf(condition)),
  ...(requirement.missingPorts.length > 0 ? [ruleMessages.loadMissingProvider] : []),
];

export const requirementHintOf = (requirement: Requirement): string | undefined =>
  isMet(requirement)
    ? undefined
    : settingsMessages.requirements.toUse(requirementStepsOf(requirement));
