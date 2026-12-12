import { Pencil } from "lucide-react";
import { useRef, useState } from "react";

import { Dialog } from "#/core/ui/Dialog.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { EditMembersForm } from "#/features/teams/EditMembersForm.tsx";

export const OpenEditMembersButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(crypto.randomUUID());

  return (
    <>
      <IconButton
        Icon={Pencil}
        label="メンバーを編集"
        onClick={() => {
          dialogRef.current?.showModal();
          setKey(crypto.randomUUID());
        }}
      />
      <Dialog dialogRef={dialogRef}>
        <EditMembersForm key={key} />
      </Dialog>
    </>
  );
};
