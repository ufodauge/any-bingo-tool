import { tileBoundFeaturesOf } from "@any-bingo/engine/tileMove.ts";
import { useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { CarryToggle } from "#/features/tileMove/CarryToggle.tsx";
import { tileMoveMessages } from "#/messages/tileMove.ts";

import styles from "#/features/tileMove/CarryToggles.module.css";

export const CarryToggles = (): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  return (
    <div role="group" aria-label={tileMoveMessages.carried} className={styles.toggles}>
      {tileBoundFeaturesOf(scope).map(({ tag, icon, label }) => (
        <CarryToggle key={tag} tag={tag} icon={icon} label={label} />
      ))}
    </div>
  );
};
