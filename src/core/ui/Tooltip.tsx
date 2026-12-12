import { useRef, type ReactNode } from "react";

import styles from "#/core/ui/Tooltip.module.css";

type Props = {
  label: string;
  children: ReactNode;
};

export const Tooltip = ({ label, children }: Props) => {
  const tipRef = useRef<HTMLSpanElement>(null);
  const show = () => tipRef.current?.togglePopover(true);
  const hide = () => tipRef.current?.togglePopover(false);

  return (
    <span
      className={styles.anchor}
      onPointerEnter={show}
      onPointerLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      <span ref={tipRef} popover="manual" role="tooltip" className={styles.tip}>
        {label}
      </span>
    </span>
  );
};
