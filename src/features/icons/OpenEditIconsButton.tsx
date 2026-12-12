import { useRef, useState } from "react";

import { Button } from "#/core/ui/Button.tsx";
import { Dialog } from "#/core/ui/Dialog.tsx";
import { EditIconsForm } from "#/features/icons/EditIconsForm.tsx";

export const OpenEditIconsButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(crypto.randomUUID());

  return (
    <>
      <Button
        onClick={() => {
          dialogRef.current?.showModal();
          setKey(crypto.randomUUID());
        }}
      >
        出現要素を編集
      </Button>
      <Dialog dialogRef={dialogRef} size="wide">
        <EditIconsForm key={key} />
      </Dialog>
    </>
  );
};
