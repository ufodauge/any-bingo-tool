import type { Slot } from "@any-bingo/contract/plugin.ts";
import { slotSettingsViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

export const SettingsViews = ({ slot }: { slot: Slot }): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  return slotSettingsViews(scope, slot).map(({ pluginId, value }) => (
    <PluginViewNodes key={pluginId} pluginId={pluginId} nodes={value} />
  ));
};
