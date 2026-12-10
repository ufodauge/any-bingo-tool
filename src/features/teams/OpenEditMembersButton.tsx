import { useRef, useState } from "react";

import { Pencil } from "lucide-react";
import { FilledIcon } from "../common/FilledIcon";
import { ModalDialog } from "../common/ModalDialog";
import { EditMembersForm } from "./EditMembersForm";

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
