import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { CSSProperties, ReactNode } from "react";

import { commonMessages } from "#/messages/common.ts";

import styles from "#/core/view/LogView.module.css";

type Props = { node: Extract<ViewNode<unknown>, { kind: "log" }> };

export const LogView = ({ node }: Props): ReactNode => (
  <ul
    className={styles.log}
    aria-label={node.label}
    style={{ "--capacity": node.capacity } as CSSProperties}
  >
    {node.entries.slice(0, node.capacity).map((entry) => (
      <li
        key={entry.id}
        className={styles.entry}
        data-fresh={entry.fresh === true ? "" : undefined}
      >
        <span className={styles.label}>{entry.label}</span>
        {entry.amount !== undefined && (
          <span className={styles.amount}>{commonMessages.gained(entry.amount)}</span>
        )}
      </li>
    ))}
  </ul>
);
