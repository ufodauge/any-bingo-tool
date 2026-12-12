import { Settings } from "lucide-react";
import { useRef } from "react";

import { Dialog } from "#/core/ui/Dialog.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { SettingsForm } from "#/features/SettingsForm.tsx";

export const OpenSettingsButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <IconButton Icon={Settings} label="設定" onClick={() => dialogRef.current?.showModal()} />
      <Dialog dialogRef={dialogRef}>
        <SettingsForm />
      </Dialog>
    </>
  );
};
