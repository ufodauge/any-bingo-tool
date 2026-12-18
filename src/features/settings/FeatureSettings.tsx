import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { isTileBound } from "@any-bingo/engine/tileMove.ts";
import { featureSettingsViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { CarryToggle } from "#/features/tileMove/CarryToggle.tsx";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";
import { tileMoveMessages } from "#/messages/tileMove.ts";

import styles from "#/features/settings/FeatureSettings.module.css";

export const FeatureSettings = ({ plugin }: { plugin: AnyPluginDefinition }): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const nodes = featureSettingsViews(scope, plugin);
  const carries = isTileBound(plugin);
  if (nodes === undefined && !carries) return null;
  return (
    <div data-feature-settings className={styles.settings}>
      {carries && <CarryToggle tag={plugin.tag!} icon="move" label={tileMoveMessages.carry} />}
      {nodes !== undefined && <PluginViewNodes pluginId={plugin.id} nodes={nodes} />}
    </div>
  );
};
