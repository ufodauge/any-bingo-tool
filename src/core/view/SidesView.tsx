import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { ViewNodeView } from "#/core/view/ViewNodeView.tsx";

import styles from "#/core/view/SidesView.module.css";

type Props = { node: Extract<ViewNode<unknown>, { kind: "sides" }> };

const SIDES = ["top", "left", "right", "bottom"] as const;

export const SidesView = ({ node }: Props): ReactNode => (
  <div className={styles.sides}>
    {SIDES.map((side) => (
      <span key={side} data-side={side}>
        <ViewNodeView node={node[side]} />
      </span>
    ))}
  </div>
);
