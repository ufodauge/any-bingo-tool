import { Users } from "lucide-react";
import type { CSSProperties } from "react";

import { TeamColumnPanels } from "#/core/plugin/panels.tsx";
import { Tooltip } from "#/core/ui/Tooltip.tsx";
import { TeamMemberInput } from "#/features/teams/TeamMemberInput.tsx";

import styles from "#/features/teams/TeamColumn.module.css";

type TeamColumnProps = {
  teamNumber: number;
  color?: string;
  members: Array<{ name: string; originalIndex: number }>;
  onMemberNameChange: (originalIndex: number, name: string) => void;
};

export const TeamColumn = ({ teamNumber, members, color, onMemberNameChange }: TeamColumnProps) => (
  <section className={styles.column} style={{ "--team": color } as CSSProperties}>
    <header className={styles.header}>
      <span className={styles.name}>チーム {teamNumber}</span>
      <Tooltip label="人数">
        <span className={styles.count}>
          <Users />
          {members.length}
        </span>
      </Tooltip>
    </header>
    {members.map((member) => (
      <TeamMemberInput
        key={member.originalIndex}
        value={member.name}
        onChange={(newName) => onMemberNameChange(member.originalIndex, newName)}
      />
    ))}
    <div className={styles.panels}>
      <TeamColumnPanels teamIndex={teamNumber - 1} />
    </div>
  </section>
);
