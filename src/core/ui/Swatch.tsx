import type { CSSProperties, ReactNode } from "react";

import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/core/ui/Swatch.module.css";

export type SwatchShape = "dot" | "ring" | "bar";

type Props = {
  color?: string;
  label: string;
  tooltip?: boolean;
  selected?: boolean;
  shape?: SwatchShape;
  children?: ReactNode;
  onSelect?: () => void;
};

export const Swatch = ({
  color,
  label,
  tooltip = true,
  selected = false,
  shape = "dot",
  children,
  onSelect,
}: Props) => (
  <Tooltip label={tooltip ? label : undefined}>
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      data-shape={shape}
      className={styles.swatch}
      style={color === undefined ? undefined : ({ "--swatch": color } as CSSProperties)}
      onClick={onSelect}
    >
      {children}
    </button>
  </Tooltip>
);
