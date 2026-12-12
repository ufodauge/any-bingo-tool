import type { ReactNode } from "react";

import type { IconComponent } from "#/core/ui/Icon.tsx";
import { IconLabel } from "#/core/ui/IconLabel.tsx";

import styles from "#/core/ui/IconField.module.css";

type Props = {
  Icon: IconComponent;
  label: string;
  children: ReactNode;
};

export const IconField = ({ Icon, label, children }: Props) => (
  <div role="group" aria-label={label} className={styles.field}>
    <IconLabel Icon={Icon} label={label} />
    {children}
  </div>
);
