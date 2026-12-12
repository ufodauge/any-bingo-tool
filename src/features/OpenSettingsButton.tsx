import { useRef } from "react";

import { Settings } from "lucide-react";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";
import { ModalDialog } from "#/features/common/ModalDialog.tsx";
import { SettingsForm } from "#/features/SettingsForm.tsx";

export const OpenSettingsButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        onClick={() => dialogRef.current?.showModal()}
        className="btn btn-primary btn-sm btn-circle"
      >
        <FilledIcon size={4} Icon={Settings} />
      </button>
      <ModalDialog dialogRef={dialogRef}>
        <SettingsForm />
      </ModalDialog>
    </>
  );
};
