import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { requirementsOf, type Requirement } from "@any-bingo/engine/requirements.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { useRef, useState, type ComponentProps, type RefObject } from "react";

import { applyRequirementAtom, disablePluginsAtom } from "#/app/requirements.ts";
import { chooseRuleAtom } from "#/app/rule.ts";
import { boardsQueryAtom, resolutionAtom, teamsQueryAtom } from "#/app/scope.ts";
import { PluginPlanDialog, type PluginPlan } from "#/features/settings/PluginPlanDialog.tsx";

type DialogProps = ComponentProps<typeof PluginPlanDialog>;

export type PluginPlanControl = {
  readonly requirementOf: (plugin: AnyPluginDefinition) => Requirement;
  readonly ask: (plan: PluginPlan) => void;
  readonly dialogProps: DialogProps;
};

export const usePluginPlan = (): PluginPlanControl => {
  const { active, registered } = useAtomValue(resolutionAtom);
  const boards = useAtomValue(boardsQueryAtom);
  const teams = useAtomValue(teamsQueryAtom);
  const applyRequirement = useSetAtom(applyRequirementAtom);
  const disablePlugins = useSetAtom(disablePluginsAtom);
  const chooseRule = useSetAtom(chooseRuleAtom);
  const dialogRef: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  const [plan, setPlan] = useState<PluginPlan>();

  return {
    requirementOf: (plugin) => requirementsOf(registered, active, { boards, teams }, plugin),
    ask: (next) => {
      setPlan(next);
      dialogRef.current?.showModal();
    },
    dialogProps: {
      dialogRef,
      plan,
      onConfirm: (confirmed) => {
        if (confirmed.kind === "enable") {
          applyRequirement({ plugin: confirmed.plugin, requirement: confirmed.requirement });
        } else {
          disablePlugins([confirmed.plugin, ...confirmed.dependents]);
        }
      },
      onDeselect: (plugin) => {
        if (plugin.slot === "rule") chooseRule(0);
        else disablePlugins([plugin]);
      },
    },
  };
};
