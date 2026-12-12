import { useAtomValue, useSetAtom } from "jotai";
import { Blocks } from "lucide-react";
import type { ReactNode } from "react";

import type { PluginAvailability } from "#/app/enabledPlugins.ts";
import { allPluginsAtom, pluginAvailabilityAtom, togglePluginAtom } from "#/app/pluginAtoms.ts";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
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
      {plugins.map(({ id, label, Icon }) => {
        const state = availability.get(id) ?? "off";
        const reason = REASONS[state];
        return (
          <IconToggle
            key={id}
            Icon={Icon ?? Blocks}
            label={reason === undefined ? label : `${label} (${reason})`}
            pressed={state === "on" || state === "locked"}
            disabled={reason !== undefined}
            onPressedChange={() => toggle(id)}
          />
        );
      })}
    </div>
  );
};
