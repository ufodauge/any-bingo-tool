import type { PropsWithChildren, ReactNode, Ref } from "react";

import { Button } from "#/core/ui/Button.tsx";
import { Dialog } from "#/core/ui/Dialog.tsx";

import styles from "#/features/common/ConfirmDialog.module.css";

type Props<T extends string> = {
  ref?: Ref<HTMLDialogElement>;
  selectees: [ReactNode, T][];
  onConfirmed: (result: T) => void;
};

export const ConfirmDialog = <T extends string = "ok" | "cancel">({
  children,
  onConfirmed,
  ref,
  selectees,
}: PropsWithChildren<Props<T>>) => (
  <Dialog dialogRef={ref}>
    {children}
    <div className={styles.actions}>
      {selectees.map(([node, value]) => (
        <form method="dialog" key={value}>
          <Button type="submit" onClick={() => onConfirmed(value)}>
            {node}
          </Button>
        </form>
      ))}
    </div>
  </Dialog>
);
