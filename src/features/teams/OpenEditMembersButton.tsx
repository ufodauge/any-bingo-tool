import { Pencil } from "lucide-react";
import { useRef, useState } from "react";

import { Dialog } from "#/core/ui/Dialog.tsx";
import { IconButton } from "#/core/ui/IconButton.tsx";
import { EditMembersForm } from "#/features/teams/EditMembersForm.tsx";
import { teamsMessages } from "#/messages/teams.ts";

export const OpenEditMembersButton = () => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [key, setKey] = useState(crypto.randomUUID());

  return (
    <>
      <IconButton
        Icon={Pencil}
        label={teamsMessages.editMembers}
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
