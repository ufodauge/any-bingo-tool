import { Settings } from "lucide-react";
import { useRef } from "react";

import { Dialog } from "#/core/ui/Dialog.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { SettingsForm } from "#/features/SettingsForm.tsx";
import { headerMessages } from "#/messages/header.ts";

export const OpenSettingsButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <IconButton
        Icon={Settings}
        label={headerMessages.openSettings}
        onClick={() => dialogRef.current?.showModal()}
      />
      <Dialog dialogRef={dialogRef}>
        <SettingsForm />
      </Dialog>
    </>
  );
};
