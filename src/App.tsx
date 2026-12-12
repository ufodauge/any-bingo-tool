import { useAtomValue } from "jotai";

import { ActivityBar } from "#/features/ActivityBar.tsx";
import { Header } from "#/features/Header.tsx";
import { MainBoardContainer } from "#/features/MainBoardContainer.tsx";
import { teamPanelOpenAtom } from "#/features/store/teamPanel.ts";
import { TeamMembersContainer } from "#/features/TeamMembersContainer.tsx";

import styles from "#/App.module.css";

export const App = () => {
  const teamOpen = useAtomValue(teamPanelOpenAtom);
  return (
    <div className={styles.root}>
      <div className={styles.layout} data-team-open={teamOpen}>
        <div className={styles.header}>
          <Header />
        </div>
        <div className={styles.board}>
          <MainBoardContainer />
        </div>
        <div className={styles.side}>
          <div className={styles.team}>
            <TeamMembersContainer />
          </div>
          <div className={styles.bar}>
            <ActivityBar />
          </div>
        </div>
      </div>
    </div>
  );
};
