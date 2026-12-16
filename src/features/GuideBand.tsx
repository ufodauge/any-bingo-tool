import { guideViews } from "@any-bingo/engine/views.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";

import styles from "#/features/GuideBand.module.css";

export const GuideBand = (): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const guides = guideViews(scope);
  if (guides.length === 0) return null;
  return (
    <div className={styles.band}>
      {guides.map(({ pluginId, value }) => (
        <PluginViewNodes key={pluginId} pluginId={pluginId} nodes={value} />
      ))}
    </div>
  );
};
