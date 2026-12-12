import type { ReactNode } from "react";

import { Icon, type IconComponent } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";

import styles from "#/core/board/CellMenuSection.module.css";

type Props = {
  label: string;
  Icon: IconComponent;
  children: ReactNode;
};

export const CellMenuSection = ({ label, Icon: Glyph, children }: Props): ReactNode => (
  <section className={styles.section} aria-label={label}>
    <span className={styles.mark}>
      <Tooltip label={label}>
        <Icon Icon={Glyph} />
      </Tooltip>
    </span>
    <div className={styles.body}>{children}</div>
  </section>
);
