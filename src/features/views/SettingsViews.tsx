import type { Slot } from "@any-bingo/contract/plugin.ts";
import { slotSettingsViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { registryAtom } from "#/app/registry.ts";
import { engineScopeAtom } from "#/app/scope.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

import styles from "#/features/views/SettingsViews.module.css";

export const SettingsViews = ({ slot }: { slot: Slot }): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const registry = useAtomValue(registryAtom);
  return slotSettingsViews(scope, slot).map(({ pluginId, value }) => (
    <div
      key={pluginId}
      role="group"
      aria-label={registry.pluginById(pluginId)?.label}
      data-slot-settings={slot}
      className={styles.settings}
    >
      <PluginViewNodes pluginId={pluginId} nodes={value} />
    </div>
  ));
};
