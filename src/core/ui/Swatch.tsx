import type { CSSProperties } from "react";

import styles from "#/core/ui/Swatch.module.css";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

type Props = {
  color: string;
  label: string;
  selected?: boolean;
  onSelect?: () => void;
};

export const Swatch = ({ color, label, selected = false, onSelect }: Props) => (
  <Tooltip label={label}>
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      className={styles.swatch}
      style={{ "--swatch": color } as CSSProperties}
      onClick={onSelect}
    />
  </Tooltip>
);
