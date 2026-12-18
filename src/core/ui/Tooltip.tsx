import { useRef, type ReactNode } from "react";

import styles from "#/core/ui/Tooltip.module.css";

type Props = {
  label: ReactNode | undefined;
  children: ReactNode;
};

export const Tooltip = ({ label, children }: Props) =>
  label === undefined ? children : <ShownTooltip label={label}>{children}</ShownTooltip>;

const ShownTooltip = ({ label, children }: { label: ReactNode; children: ReactNode }) => {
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
