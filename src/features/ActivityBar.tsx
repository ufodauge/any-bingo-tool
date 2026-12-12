import { useAtom } from "jotai";
import { Users } from "lucide-react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { teamPanelOpenAtom } from "#/features/store/teamPanel.ts";
import { commonMessages } from "#/messages/common.ts";
import { teamsMessages } from "#/messages/teams.ts";

import styles from "#/features/ActivityBar.module.css";

export const ActivityBar = () => {
  const [teamOpen, setTeamOpen] = useAtom(teamPanelOpenAtom);
  return (
    <nav aria-label={commonMessages.panels} className={styles.bar}>
      <IconToggle
        Icon={Users}
        label={teamsMessages.panel}
        pressed={teamOpen}
        onPressedChange={setTeamOpen}
      />
    </nav>
  );
};
