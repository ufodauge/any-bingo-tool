import type { PluginAvailability } from "@any-bingo/engine/enabling.ts";
import { useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { resolutionAtom, togglePluginAtom } from "#/app/scope.ts";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { blockReasonLabelOf } from "#/features/settings/blockReason.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/PluginToggles.module.css";

const reasonOf = (availability: PluginAvailability): string | undefined => {
  switch (availability.kind) {
    case "locked":
      return settingsMessages.features.locked;
    case "blocked":
      return blockReasonLabelOf(availability.reason);
    default:
      return undefined;
  }
};

export const PluginToggles = (): ReactNode => {
  const { plugins } = useAtomValue(registryAtom);
  const { availability } = useAtomValue(resolutionAtom);
  const toggle = useSetAtom(togglePluginAtom);
  return (
    <div role="group" aria-label={settingsMessages.features.group} className={styles.toggles}>
      {plugins
        .filter((plugin) => plugin.slot === undefined)
        .map(({ id, label, icon }) => {
          const state = availability.get(id) ?? { kind: "off" as const };
          const reason = reasonOf(state);
          return (
            <IconToggle
              key={id}
              Icon={iconOf(icon)}
              label={reason === undefined ? label : `${label} (${reason})`}
              pressed={state.kind === "on" || state.kind === "locked"}
              disabled={state.kind === "locked" || state.kind === "blocked"}
              onPressedChange={() => toggle(id)}
            />
          );
        })}
    </div>
  );
};
