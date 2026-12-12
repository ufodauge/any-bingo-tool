import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

import { type IconComponent } from "#/core/ui/Icon.tsx";

import styles from "#/core/ui/Disclosure.module.css";

type Props = {
  Icon: IconComponent;
  label: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

export const Disclosure = ({ Icon, label, defaultOpen = false, children }: Props) => (
  <details open={defaultOpen || undefined} className={styles.disclosure}>
    <summary className={styles.summary}>
      <Icon />
      <span className={styles.title}>{label}</span>
      <ChevronRight className={styles.chevron} aria-hidden />
    </summary>
    <div className={styles.body}>{children}</div>
  </details>
);
