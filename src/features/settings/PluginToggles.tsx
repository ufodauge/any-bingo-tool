import { useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import type { PluginAvailability } from "#/app/enabledPlugins.ts";
import { allPluginsAtom, pluginAvailabilityAtom, togglePluginAtom } from "#/app/pluginAtoms.ts";
import { Toggle } from "#/core/ui/Toggle.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/features/settings/PluginToggles.module.css";

const REASONS: Partial<Record<PluginAvailability, string>> = {
  locked: "選んでいる配置が使うため、切り替えられない",
  blocked: "必要な機能がオフのため、使えない",
};

export const PluginToggles = (): ReactNode => {
  const plugins = useAtomValue(allPluginsAtom);
  const availability = useAtomValue(pluginAvailabilityAtom);
  const toggle = useSetAtom(togglePluginAtom);
  return (
    <div role="group" aria-label="機能" className={styles.toggles}>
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
