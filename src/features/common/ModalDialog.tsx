import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";

type Props = {
  dialogRef: Ref<HTMLDialogElement>;
  boxClassName?: string;
  children: ReactNode;
};

export const ModalDialog = ({ dialogRef, boxClassName = "", children }: Props) =>
  createPortal(
    <dialog ref={dialogRef} className="modal">
      <div className={`modal-box bg-base-100/90 backdrop-blur-lg ${boxClassName}`}>{children}</div>
      <form method="dialog" className="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>,
    document.body,
  );
