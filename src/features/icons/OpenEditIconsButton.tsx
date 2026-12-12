import { Images } from "lucide-react";
import { useRef, useState } from "react";

import { Dialog } from "#/core/ui/Dialog.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { EditIconsForm } from "#/features/icons/EditIconsForm.tsx";
import { iconsMessages } from "#/messages/icons.ts";

export const OpenEditIconsButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(crypto.randomUUID());

  return (
    <>
      <IconButton
        Icon={Images}
        label={iconsMessages.open}
        onClick={() => {
          dialogRef.current?.showModal();
          setKey(crypto.randomUUID());
        }}
      />
      <Dialog dialogRef={dialogRef} size="wide">
        <EditIconsForm key={key} />
      </Dialog>
    </>
  );
};
