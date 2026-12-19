import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { featureSettingsViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

import styles from "#/features/settings/FeatureSettings.module.css";

export const FeatureSettings = ({ plugin }: { plugin: AnyPluginDefinition }): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const nodes = featureSettingsViews(scope, plugin);
  if (nodes === undefined) return null;
  return (
    <div data-feature-settings className={styles.settings}>
      <PluginViewNodes pluginId={plugin.id} nodes={nodes} />
    </div>
  );
};
