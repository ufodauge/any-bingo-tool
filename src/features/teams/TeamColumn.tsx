import { useDroppable } from "@dnd-kit/react";
import { UserRound } from "lucide-react";
import { useRef, ViewTransition, type CSSProperties } from "react";

import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { TeamColumnViews } from "#/features/teams/TeamColumnViews.tsx";
import { teamGroupKey } from "#/features/teams/teamGroups.ts";
import { MEMBER_DRAG_TYPE, TeamMember } from "#/features/teams/TeamMember.tsx";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/teams/TeamColumn.module.css";

const COLUMN_DRAG_TYPE = "column";

type TeamColumnProps = {
  teamId: number;
  color?: string;
  members: Array<{ id: string; name: string }>;
  onMemberNameChange: (id: string, name: string) => void;
};

export const TeamColumn = ({ teamId, members, color, onMemberNameChange }: TeamColumnProps) => {
  const groupKey = teamGroupKey(teamId);
  const columnRef = useRef<HTMLElement>(null);
  const { isDropTarget } = useDroppable({
    id: groupKey,
    type: COLUMN_DRAG_TYPE,
    accept: MEMBER_DRAG_TYPE,
    element: columnRef,
  });

  return (
    <section
      ref={columnRef}
      className={styles.column}
      style={{ "--team": color } as CSSProperties}
      data-drop-target={isDropTarget}
    >
      <header className={styles.header}>
        <span className={styles.name}>{teamsMessages.teamName(teamId + 1)}</span>
        <Tooltip label={teamsMessages.memberCount}>
          <span className={styles.count}>
            <UserRound />
            {members.length}
          </span>
        </Tooltip>
      </header>
      {members.map((member, index) => (
        <ViewTransition key={member.id} name={`member-${member.id}`} enter="pop" exit="pop">
          <TeamMember
            id={member.id}
            name={member.name}
            groupKey={groupKey}
            index={index}
            onNameChange={onMemberNameChange}
          />
        </ViewTransition>
      ))}
      <div className={styles.panels}>
        <TeamColumnViews teamIndex={teamId} />
      </div>
    </section>
  );
};
