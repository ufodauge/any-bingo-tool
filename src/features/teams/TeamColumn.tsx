import { UserRound } from "lucide-react";
import { ViewTransition, type CSSProperties } from "react";

import { TeamColumnPanels } from "#/core/plugin/panels.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { TeamMemberInput } from "#/features/teams/TeamMemberInput.tsx";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/teams/TeamColumn.module.css";

type TeamColumnProps = {
  teamNumber: number;
  color?: string;
  members: Array<{ id: string; name: string; originalIndex: number }>;
  onMemberNameChange: (originalIndex: number, name: string) => void;
};

export const TeamColumn = ({ teamNumber, members, color, onMemberNameChange }: TeamColumnProps) => (
  <section className={styles.column} style={{ "--team": color } as CSSProperties}>
    <header className={styles.header}>
      <span className={styles.name}>{teamsMessages.teamName(teamNumber)}</span>
      <Tooltip label={teamsMessages.memberCount}>
        <span className={styles.count}>
          <UserRound />
          {members.length}
        </span>
      </Tooltip>
    </header>
    {members.map((member) => (
      <ViewTransition key={member.id} name={`member-${member.id}`} enter="pop" exit="pop">
        <div className={styles.member}>
          <TeamMemberInput
            value={member.name}
            onChange={(newName) => onMemberNameChange(member.originalIndex, newName)}
          />
        </div>
      </ViewTransition>
    ))}
    <div className={styles.panels}>
      <TeamColumnPanels teamIndex={teamNumber - 1} />
    </div>
  </section>
);
