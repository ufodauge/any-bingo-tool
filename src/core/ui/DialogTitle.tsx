import type { ReactNode } from "react";

import styles from "#/core/ui/DialogTitle.module.css";

export const DialogTitle = ({ children }: { children: ReactNode }) => (
  <h2 className={styles.title}>{children}</h2>
);
