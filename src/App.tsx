import { Header } from "#/features/Header.tsx";
import { MainBoardContainer } from "#/features/MainBoardContainer.tsx";
import { TeamMembersContainer } from "#/features/TeamMembersContainer.tsx";

import styles from "#/App.module.css";

export const App = () => (
  <div className={styles.root}>
    <div className={styles.layout}>
      <div className={styles.header}>
        <Header />
      </div>
      <div className={styles.board}>
        <MainBoardContainer />
      </div>
      <div className={styles.team}>
        <TeamMembersContainer />
      </div>
    </div>
  </div>
);
