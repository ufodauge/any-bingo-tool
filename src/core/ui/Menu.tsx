import { useId, type ReactNode } from "react";

import type { IconComponent } from "#/core/ui/Icon.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";

import styles from "#/core/ui/Menu.module.css";

type Props = {
  label: string;
  Icon: IconComponent;
  children: ReactNode;
};

export const Menu = ({ label, Icon, children }: Props) => {
  const menuId = useId();
  return (
    <span className={styles.anchor}>
      <IconButton Icon={Icon} label={label} popoverTarget={menuId} />
      <div id={menuId} popover="auto" role="menu" className={styles.menu}>
        {children}
      </div>
    </span>
  );
};
