import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { dependentsOf, isMet, requirementsOf } from "@any-bingo/engine/requirements.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { useRef, useState, type ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { applyRequirementAtom, disablePluginsAtom } from "#/app/requirements.ts";
import { boardsQueryAtom, resolutionAtom, teamsQueryAtom, togglePluginAtom } from "#/app/scope.ts";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { PluginPlanDialog, type PluginPlan } from "#/features/settings/PluginPlanDialog.tsx";
import { requirementHintOf } from "#/features/settings/requirementLabels.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/PluginToggles.module.css";

export const PluginToggles = (): ReactNode => {
  const { plugins } = useAtomValue(registryAtom);
  const resolution = useAtomValue(resolutionAtom);
  const boards = useAtomValue(boardsQueryAtom);
  const teams = useAtomValue(teamsQueryAtom);
  const toggle = useSetAtom(togglePluginAtom);
  const applyRequirement = useSetAtom(applyRequirementAtom);
  const disablePlugins = useSetAtom(disablePluginsAtom);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [plan, setPlan] = useState<PluginPlan>();
  const { availability, active, registered } = resolution;

  const requirementOf = (plugin: AnyPluginDefinition) =>
    requirementsOf(registered, active, { boards, teams }, plugin);

  const ask = (next: PluginPlan): void => {
    setPlan(next);
    dialogRef.current?.showModal();
  };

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

  const confirm = (confirmed: PluginPlan): void => {
    if (confirmed.kind === "enable") {
      applyRequirement({ plugin: confirmed.plugin, requirement: confirmed.requirement });
    } else {
      disablePlugins([confirmed.plugin, ...confirmed.dependents]);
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
            <IconToggle
              key={plugin.id}
              Icon={iconOf(plugin.icon)}
              label={plugin.label}
              hint={
                state.kind === "locked"
                  ? settingsMessages.features.locked
                  : isOn
                    ? undefined
                    : requirementHintOf(requirementOf(plugin))
              }
              pressed={isOn}
              disabled={state.kind === "locked"}
              onPressedChange={() => press(plugin)}
            />
          );
        })}
      <PluginPlanDialog
        dialogRef={dialogRef}
        plan={plan}
        onConfirm={confirm}
        onDeselect={(plugin) => disablePlugins([plugin])}
      />
    </div>
  );
};
