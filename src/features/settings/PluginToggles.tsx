import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { dependentsOf, isMet, usableUnderRuleOf } from "@any-bingo/engine/requirements.ts";
import { useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { resolutionAtom, togglePluginAtom } from "#/app/scope.ts";
import { IconCheckbox } from "#/core/ui/IconCheckbox.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { FeatureSettings } from "#/features/settings/FeatureSettings.tsx";
import { PluginPlanDialog } from "#/features/settings/PluginPlanDialog.tsx";
import { requirementHintOf } from "#/features/settings/requirementLabels.ts";
import { usePluginPlan } from "#/features/settings/usePluginPlan.ts";
import { ruleMessages } from "#/messages/rules.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/PluginToggles.module.css";

export const PluginToggles = (): ReactNode => {
  const { plugins } = useAtomValue(registryAtom);
  const { availability, active, registered, slots } = useAtomValue(resolutionAtom);
  const toggle = useSetAtom(togglePluginAtom);
  const { requirementOf, ask, dialogProps } = usePluginPlan();

  const rule = registered.find((plugin) => plugin.id === slots.ruleId);
  const usableUnderRule = rule === undefined ? undefined : usableUnderRuleOf(registered, rule);

  const hintOf = (plugin: AnyPluginDefinition): string | undefined =>
    requirementHintOf(requirementOf(plugin)) ??
    (usableUnderRule?.has(plugin.id) === false ? ruleMessages.unusedByRule : undefined);

  const press = (plugin: AnyPluginDefinition): void => {
    if (availability.get(plugin.id)?.kind === "on") {
      const dependents = dependentsOf(active, plugin);
      if (dependents.length === 0) toggle(plugin.id);
      else ask({ kind: "disable", plugin, dependents });
      return;
    }
    const requirement = requirementOf(plugin);
    if (isMet(requirement)) toggle(plugin.id);
    else {
      ask({
        kind: "enable",
        plugin,
        requirement,
        isChosen: availability.get(plugin.id)?.kind === "blocked",
      });
    }
  };

  return (
    <div role="group" aria-label={settingsMessages.features.group} className={styles.toggles}>
      {plugins
        .filter((plugin) => plugin.slot === undefined)
        .map((plugin) => {
          const state = availability.get(plugin.id) ?? { kind: "off" as const };
          const isOn = state.kind === "on" || state.kind === "locked";
          return (
            <div key={plugin.id} className={styles.pluginContainer}>
              <IconCheckbox
                Icon={iconOf(plugin.icon)}
                label={plugin.label}
                hint={
                  state.kind === "locked"
                    ? settingsMessages.features.locked
                    : isOn
                      ? undefined
                      : hintOf(plugin)
                }
                checked={isOn}
                disabled={state.kind === "locked"}
                onCheckedChange={() => press(plugin)}
              />
              {isOn && <FeatureSettings plugin={plugin} />}
            </div>
          );
        })}
      <PluginPlanDialog {...dialogProps} />
    </div>
  );
};
