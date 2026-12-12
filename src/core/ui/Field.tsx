import type { ReactNode } from "react";

import styles from "#/core/ui/Field.module.css";

type Props = {
  label: string;
  group?: boolean;
  children: ReactNode;
};

export const Field = ({ label, group = false, children }: Props) =>
  group ? (
    <div role="group" aria-label={label} className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
    </div>
  ) : (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
    </label>
  );
