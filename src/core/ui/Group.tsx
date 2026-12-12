import type { ReactNode } from "react";

import styles from "#/core/ui/Group.module.css";

type Props = {
  legend: string;
  children: ReactNode;
};

export const Group = ({ legend, children }: Props) => (
  <fieldset className={styles.group}>
    <legend className={styles.legend}>{legend}</legend>
    <div className={styles.body}>{children}</div>
  </fieldset>
);
