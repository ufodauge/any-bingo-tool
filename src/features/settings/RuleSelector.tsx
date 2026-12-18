import { requirementsOf } from "@any-bingo/engine/requirements.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { Ban, SlidersHorizontal, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { applyRequirementAtom } from "#/app/requirements.ts";
import { chooseRuleAtom } from "#/app/rule.ts";
import { boardsQueryAtom, resolutionAtom, teamsQueryAtom } from "#/app/scope.ts";
import { Icon } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { requirementHintOf } from "#/features/settings/requirementLabels.ts";
import { SettingsViews } from "#/features/views/SettingsViews.tsx";
import { ruleMessages } from "#/messages/rules.ts";

import styles from "#/features/settings/RuleSelector.module.css";

const NO_RULE = "";

export const RuleSelector = (): ReactNode => {
  const registry = useAtomValue(registryAtom);
  const { slots, availability, active, registered } = useAtomValue(resolutionAtom);
  const boards = useAtomValue(boardsQueryAtom);
  const teams = useAtomValue(teamsQueryAtom);
  const chooseRule = useSetAtom(chooseRuleAtom);
  const applyRequirement = useSetAtom(applyRequirementAtom);
  const rules = registry.plugins.filter((plugin) => plugin.slot === "rule");
  if (rules.length === 0) return null;
  const chosen = rules.find((plugin) => plugin.id === slots.ruleId);
  const state = chosen === undefined ? undefined : availability.get(chosen.id);
  const options = [
    { value: NO_RULE, label: ruleMessages.none, Icon: Ban },
    ...rules.map((plugin) => ({
      value: plugin.id,
      label: plugin.label,
      Icon: iconOf(plugin.icon),
    })),
  ];
  return (
    <>
      <IconField Icon={iconOf("crown")} label={ruleMessages.label}>
        <SegmentedControl
          label={ruleMessages.label}
          options={options}
          value={chosen?.id ?? NO_RULE}
          onChange={(id) => chooseRule(registry.pluginById(id)?.tag ?? 0)}
        />
        {state?.kind === "blocked" && chosen !== undefined && (
          <span className={styles.blocked}>
            <Tooltip
              label={
                requirementHintOf(requirementsOf(registered, active, { boards, teams }, chosen)) ??
                ruleMessages.blocked
              }
            >
              <span role="img" aria-label={ruleMessages.blocked} className={styles.warning}>
                <Icon Icon={TriangleAlert} />
              </span>
            </Tooltip>
            <IconButton
              Icon={SlidersHorizontal}
              label={ruleMessages.fit}
              variant="default"
              onClick={() =>
                applyRequirement({
                  plugin: chosen,
                  requirement: requirementsOf(registered, active, { boards, teams }, chosen),
                })
              }
            />
          </span>
        )}
      </IconField>
      <SettingsViews group="rule" />
    </>
  );
};
