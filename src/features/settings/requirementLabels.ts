import { isMet, type Requirement } from "@any-bingo/engine/requirements.ts";

import { conditionLabelOf } from "#/features/settings/blockReason.ts";
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const requirementHintOf = (requirement: Requirement): string | undefined =>
  isMet(requirement)
    ? undefined
    : settingsMessages.requirements.needs([
        ...requirement.plugins.map(({ label }) => label),
        ...requirement.fixes.map(({ condition }) => conditionLabelOf(condition)),
        ...requirement.missingPorts.map(ruleMessages.missingPort),
      ]);
