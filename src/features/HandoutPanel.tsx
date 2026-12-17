import { handoutViews } from "@any-bingo/engine/views.ts";
import { useAtom, useAtomValue } from "jotai";
import type { ReactNode } from "react";

import { engineScopeAtom } from "#/app/scope.ts";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { DocView } from "#/core/view/DocView.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { handoutOpenAtom } from "#/features/store/handout.ts";
import { handoutMessages } from "#/messages/handout.ts";

import styles from "#/features/HandoutPanel.module.css";

export const HandoutPanel = (): ReactNode => {
  const scope = useAtomValue(engineScopeAtom);
  const [open, setOpen] = useAtom(handoutOpenAtom);
  const handouts = handoutViews(scope);
  if (!open || handouts.length === 0) return null;
  return (
    <aside className={styles.panel} aria-label={handoutMessages.panel}>
      <div className={styles.bar}>
        <IconButton
          Icon={iconOf("printer")}
          label={handoutMessages.print}
          onClick={() => window.print()}
        />
        <IconButton
          Icon={iconOf("x")}
          label={handoutMessages.close}
          onClick={() => setOpen(false)}
        />
      </div>
      <div className={styles.document} data-print-area>
        {handouts.map(({ pluginId, value }) => (
          <DocView key={pluginId} blocks={value} />
        ))}
      </div>
    </aside>
  );
};
