import { needsConfirmation } from "@any-bingo/engine/requirements.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { Ban, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { chooseRuleAtom } from "#/app/rule.ts";
import { resolutionAtom } from "#/app/scope.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { PluginPlanDialog } from "#/features/settings/PluginPlanDialog.tsx";
import { requirementHintOf } from "#/features/settings/requirementLabels.ts";
import { usePluginPlan } from "#/features/settings/usePluginPlan.ts";
import { SettingsViews } from "#/features/views/SettingsViews.tsx";
import { ruleMessages } from "#/messages/rules.ts";

const NO_RULE = "";

export const RuleSelector = (): ReactNode => {
  const registry = useAtomValue(registryAtom);
  const { slots, availability } = useAtomValue(resolutionAtom);
  const chooseRule = useSetAtom(chooseRuleAtom);
  const { requirementOf, ask, dialogProps } = usePluginPlan();
  const rules = registry.plugins.filter((plugin) => plugin.slot === "rule");
  if (rules.length === 0) return null;
  const chosen = rules.find((plugin) => plugin.id === slots.ruleId);
  const options = [
    { value: NO_RULE, label: ruleMessages.none, Icon: Ban },
    ...rules.map((plugin) => ({
      value: plugin.id,
      label: plugin.label,
      Icon: iconOf(plugin.icon),
    })),
  ];

  const choose = (id: string): void => {
    const plugin = rules.find((rule) => rule.id === id);
    if (plugin === undefined) return chooseRule(0);
    const requirement = requirementOf(plugin);
    if (!needsConfirmation(requirement)) chooseRule(plugin.tag ?? 0);
    else ask({ kind: "enable", plugin, requirement, isChosen: plugin.id === chosen?.id });
  };

  return (
    <>
      <IconField Icon={iconOf("crown")} label={ruleMessages.label}>
        <SegmentedControl
          label={ruleMessages.label}
          options={options}
          value={chosen?.id ?? NO_RULE}
          onChange={choose}
        />
        {chosen !== undefined && availability.get(chosen.id)?.kind === "blocked" && (
          <IconButton
            Icon={TriangleAlert}
            label={ruleMessages.blocked}
            hint={requirementHintOf(requirementOf(chosen))}
            variant="default"
            onClick={() =>
              ask({
                kind: "enable",
                plugin: chosen,
                requirement: requirementOf(chosen),
                isChosen: true,
              })
            }
          />
        )}
      </IconField>
      <PluginPlanDialog {...dialogProps} />
      <SettingsViews group="rule" />
    </>
  );
};
