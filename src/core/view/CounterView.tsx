import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { CSSProperties, ReactNode } from "react";

import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { cssColorOf } from "#/core/view/color.ts";

import styles from "#/core/view/CounterView.module.css";

type Props = { node: Extract<ViewNode<unknown>, { kind: "counter" }> };

export const CounterView = ({ node }: Props): ReactNode => (
  <Tooltip label={node.label}>
    <div className={styles.entry} role="group" aria-label={node.label}>
      <output className={styles.total}>{node.value}</output>
      {node.mark !== undefined && (
        <span
          className={styles.mark}
          style={{ "--mark": cssColorOf(node.mark) } as CSSProperties}
        />
      )}
    </div>
  </Tooltip>
);
