import type { IconName } from "@any-bingo/contract/icon.ts";
import type { ReactNode } from "react";

import { Icon } from "#/core/ui/Icon.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { iconOf } from "#/core/view/icons.ts";

import styles from "#/features/board/CellMenuSection.module.css";

type Props = {
  label?: string;
  icon: IconName;
  children: ReactNode;
};

export const CellMenuSection = ({ label, icon, children }: Props): ReactNode => (
  <section className={styles.section} aria-label={label}>
    <span className={styles.mark} aria-hidden={label === undefined ? true : undefined}>
      <Tooltip label={label}>
        <Icon Icon={iconOf(icon)} />
      </Tooltip>
    </span>
    <div className={styles.body}>{children}</div>
  </section>
);
