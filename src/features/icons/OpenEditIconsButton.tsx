import { useRef, useState } from "react";

import { Button } from "#/core/ui/Button.tsx";
import { Dialog } from "#/core/ui/Dialog.tsx";
import { EditIconsForm } from "#/features/icons/EditIconsForm.tsx";
import { iconsMessages } from "#/messages/icons.ts";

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
        {iconsMessages.open}
      </Button>
      <Dialog dialogRef={dialogRef} size="wide">
        <EditIconsForm key={key} />
      </Dialog>
    </>
  );
};
