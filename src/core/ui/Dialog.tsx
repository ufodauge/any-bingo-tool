import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";

import styles from "#/core/ui/Dialog.module.css";

type Props = {
  dialogRef?: Ref<HTMLDialogElement>;
  size?: "md" | "wide";
  children: ReactNode;
};

export const Dialog = ({ dialogRef, size = "md", children }: Props) =>
  createPortal(
    <dialog ref={dialogRef} closedby="any" data-size={size} className={styles.dialog}>
      {children}
    </dialog>,
    document.body,
  );
