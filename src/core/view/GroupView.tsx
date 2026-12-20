import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { CSSProperties, ReactNode } from "react";

import { ViewNodeList } from "#/core/view/ViewNodeView.tsx";

import styles from "#/core/view/GroupView.module.css";

type GroupNode = Extract<ViewNode<unknown>, { kind: "group" }>;

type Props = { node: GroupNode };

const columnCountOf = (node: GroupNode): number =>
  Math.max(1, ...node.children.map((row) => (row.kind === "group" ? row.children.length : 1)));

const styleOf = (node: GroupNode): CSSProperties | undefined =>
  node.arrangement === "table"
    ? ({ "--columns": columnCountOf(node) } as CSSProperties)
    : undefined;

export const GroupView = ({ node }: Props): ReactNode => (
  <div
    role="group"
    aria-label={node.label}
    data-arrangement={node.arrangement}
    style={styleOf(node)}
    className={styles.group}
  >
    <ViewNodeList nodes={node.children} />
  </div>
);
