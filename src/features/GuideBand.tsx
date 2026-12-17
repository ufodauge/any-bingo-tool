import { guideViews, handoutViews } from "@any-bingo/engine/views.ts";
import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { handoutOpenAtom } from "#/features/store/handout.ts";
import { PluginViewNodes } from "#/features/views/PluginViewNodes.tsx";
import { handoutMessages } from "#/messages/handout.ts";

import styles from "#/features/GuideBand.module.css";

export const GuideBand = (): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const [handoutOpen, setHandoutOpen] = useAtom(handoutOpenAtom);
  const guides = guideViews(scope);
  const hasHandout = handoutViews(scope).length > 0;
  if (guides.length === 0 && !hasHandout) return null;
  return (
    <div className={styles.band}>
      {guides.map(({ pluginId, value }) => (
        <PluginViewNodes key={pluginId} pluginId={pluginId} nodes={value} />
      ))}
      {hasHandout && (
        <IconToggle
          Icon={iconOf("book-open")}
          label={handoutMessages.open}
          pressed={handoutOpen}
          onPressedChange={setHandoutOpen}
        />
      )}
    </div>
  );
};
