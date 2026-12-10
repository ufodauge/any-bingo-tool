import { useRef } from "react";

import { Settings } from "lucide-react";
import { FilledIcon } from "./common/FilledIcon";
import { ModalDialog } from "./common/ModalDialog";
import { SettingsForm } from "./SettingsForm";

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
