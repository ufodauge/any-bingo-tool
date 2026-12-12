import { useSortable } from "@dnd-kit/react/sortable";
import { useRef } from "react";

import { DragHandle } from "#/core/ui/DragHandle.tsx";
import { TeamMemberInput } from "#/features/teams/TeamMemberInput.tsx";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/teams/TeamMember.module.css";

export const MEMBER_DRAG_TYPE = "member";

type Props = {
  id: string;
  name: string;
  groupKey: string;
  index: number;
  onNameChange: (id: string, name: string) => void;
};

export const TeamMember = ({ id, name, groupKey, index, onNameChange }: Props) => {
  const elementRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  useSortable({
    id,
    index,
    group: groupKey,
    type: MEMBER_DRAG_TYPE,
    accept: MEMBER_DRAG_TYPE,
    element: elementRef,
    handle: handleRef,
  });

  return (
    <div ref={elementRef} className={styles.member}>
      <DragHandle ref={handleRef} label={teamsMessages.dragMember} />
      <TeamMemberInput value={name} onChange={(newName) => onNameChange(id, newName)} />
    </div>
  );
};
