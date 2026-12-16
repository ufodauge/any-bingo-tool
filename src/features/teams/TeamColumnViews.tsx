import { teamColumnViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

export const TeamColumnViews = ({ teamIndex }: { teamIndex: number }): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  return teamColumnViews(scope, teamIndex).map(({ pluginId, value }) => (
    <PluginViewNodes key={pluginId} pluginId={pluginId} nodes={value} />
  ));
};
