import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { ViewNodeList } from "#/core/view/ViewNodeView.tsx";

import styles from "#/core/view/GroupView.module.css";

type Props = { node: Extract<ViewNode<unknown>, { kind: "group" }> };

export const GroupView = ({ node }: Props): ReactNode => (
  <div
    role="group"
    aria-label={node.label}
    data-arrangement={node.arrangement}
    className={styles.group}
  >
    <ViewNodeList nodes={node.children} />
  </div>
);
