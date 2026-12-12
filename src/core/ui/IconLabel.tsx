import type { IconComponent } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/core/ui/IconLabel.module.css";

type Props = {
  Icon: IconComponent;
  label: string;
};

export const IconLabel = ({ Icon, label }: Props) => (
  <Tooltip label={label}>
    <span role="img" aria-label={label} className={styles.iconLabel}>
      <Icon />
    </span>
  </Tooltip>
);
