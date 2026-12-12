import type { ReactNode } from "react";

import styles from "#/core/ui/Field.module.css";

type Props = {
  label: string;
  children: ReactNode;
};

export const Field = ({ label, children }: Props) => (
  <label className={styles.field}>
    <span className={styles.label}>{label}</span>
    {children}
  </label>
);
