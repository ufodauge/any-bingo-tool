import { useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import type { PluginAvailability } from "#/app/enabledPlugins.ts";
import { allPluginsAtom, pluginAvailabilityAtom, togglePluginAtom } from "#/app/pluginAtoms.ts";
import { Toggle } from "#/core/ui/Toggle.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/settings/PluginToggles.module.css";

const REASONS: Partial<Record<PluginAvailability, string>> = {
  locked: settingsMessages.features.locked,
  blocked: settingsMessages.features.blocked,
};

export const PluginToggles = (): ReactNode => {
  const plugins = useAtomValue(allPluginsAtom);
  const availability = useAtomValue(pluginAvailabilityAtom);
  const toggle = useSetAtom(togglePluginAtom);
  return (
    <div role="group" aria-label={settingsMessages.features.group} className={styles.toggles}>
      {plugins.map(({ id, label }) => {
        const state = availability.get(id) ?? "off";
        const reason = REASONS[state];
        const toggleView = (
          <Toggle
            label={label}
            checked={state === "on" || state === "locked"}
            disabled={reason !== undefined}
            onChange={() => toggle(id)}
          />
        );
        return reason === undefined ? (
          <span key={id}>{toggleView}</span>
        ) : (
          <Tooltip key={id} label={reason}>
            {toggleView}
          </Tooltip>
        );
      })}
    </div>
  );
};
