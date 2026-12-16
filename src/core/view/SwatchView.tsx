import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { CSSProperties, ReactNode } from "react";

import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { cssColorOf } from "#/core/view/color.ts";

import styles from "#/core/view/SwatchView.module.css";

type Props = { node: Extract<ViewNode<unknown>, { kind: "swatch" }> };

export const SwatchView = ({ node }: Props): ReactNode => (
  <Tooltip label={node.label}>
    <span
      role="img"
      aria-label={node.label}
      className={styles.swatch}
      style={{ "--swatch": cssColorOf(node.color) } as CSSProperties}
    />
  </Tooltip>
);
