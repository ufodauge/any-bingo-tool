import { useRef, useState } from "react";

import { Pencil } from "lucide-react";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";
import { ModalDialog } from "#/features/common/ModalDialog.tsx";
import { EditMembersForm } from "#/features/teams/EditMembersForm.tsx";

export const OpenEditMembersButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(crypto.randomUUID());

  return (
    <>
      <div className="tooltip tooltip-bottom" data-tip="メンバーを編集">
        <button
          aria-label="メンバーを編集"
          onClick={() => {
            dialogRef.current?.showModal();
            setKey(crypto.randomUUID());
          }}
          className="btn btn-primary btn-sm btn-square"
        >
          <FilledIcon size={5} Icon={Pencil} />
        </button>
      </div>
      <ModalDialog dialogRef={dialogRef}>
        <EditMembersForm key={key} />
      </ModalDialog>
    </>
  );
};
