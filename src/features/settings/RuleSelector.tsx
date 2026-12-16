import { remediesFor } from "@any-bingo/engine/conditions.ts";
import { useAtomValue, useSetAtom } from "jotai";
import { Ban, SlidersHorizontal, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { applyRemediesAtom } from "#/app/remedies.ts";
import { boardsQueryAtom, resolutionAtom, teamsQueryAtom } from "#/app/scope.ts";
import { editStatusAtom } from "#/app/status.ts";
import { withRuleTag } from "#/app/statusEdits.ts";
import { Icon } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { IconField } from "#/core/ui/IconField.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { blockReasonLabelOf } from "#/features/settings/blockReason.ts";
import { SettingsViews } from "#/features/views/SettingsViews.tsx";
import { ruleMessages } from "#/messages/rules.ts";

import styles from "#/features/settings/RuleSelector.module.css";

const NO_RULE = "";

export const RuleSelector = (): ReactNode => {
  const registry = useAtomValue(registryAtom);
  const { slots, availability } = useAtomValue(resolutionAtom);
  const boards = useAtomValue(boardsQueryAtom);
  const teams = useAtomValue(teamsQueryAtom);
  const editStatus = useSetAtom(editStatusAtom);
  const applyRemedies = useSetAtom(applyRemediesAtom);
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
          onChange={(id) =>
            editStatus((status) => withRuleTag(status, registry.pluginById(id)?.tag ?? 0))
          }
        />
        {state?.kind === "blocked" && chosen !== undefined && (
          <span className={styles.blocked}>
            <Tooltip label={`${ruleMessages.blocked}: ${blockReasonLabelOf(state.reason)}`}>
              <span role="img" aria-label={ruleMessages.blocked} className={styles.warning}>
                <Icon Icon={TriangleAlert} />
              </span>
            </Tooltip>
            <IconButton
              Icon={SlidersHorizontal}
              label={ruleMessages.fit}
              variant="default"
              onClick={() => applyRemedies(remediesFor(chosen.conditions ?? [], { boards, teams }))}
            />
          </span>
        )}
      </IconField>
      <SettingsViews group="rule" />
    </>
  );
};
