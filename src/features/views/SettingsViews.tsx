import type { SettingsGroup } from "@any-bingo/contract/view.ts";
import { settingsViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

export const SettingsViews = ({ group }: { group: SettingsGroup }): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  return settingsViews(scope, group).map(({ pluginId, value }) => (
    <PluginViewNodes key={pluginId} pluginId={pluginId} nodes={value} />
  ));
};
