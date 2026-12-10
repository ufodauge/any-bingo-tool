import { useRef, useState } from "react";

import { ModalDialog } from "../common/ModalDialog";
import { EditIconsForm } from "./EditIconsForm";

export const OpenEditIconsButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(crypto.randomUUID());

  return (
    <>
      <button
        type="button"
        onClick={() => {
          dialogRef.current?.showModal();
          setKey(crypto.randomUUID());
        }}
        className="btn btn-soft btn-sm"
      >
        出現要素を編集
      </button>
      <ModalDialog dialogRef={dialogRef} boxClassName="max-w-3xl">
        <EditIconsForm key={key} />
      </ModalDialog>
    </>
  );
};
