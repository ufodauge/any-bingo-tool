import { useAtomValue } from "jotai";

import { gameStatusAtom } from "#/app/status.ts";
import { paletteStyleOf } from "#/core/view/color.ts";
import { IconResourcesContext } from "#/core/view/context.ts";
import { ActivityBar } from "#/features/ActivityBar.tsx";
import { Header } from "#/features/Header.tsx";
import { MainBoardContainer } from "#/features/MainBoardContainer.tsx";
import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";
import { teamPanelOpenAtom } from "#/features/store/teamPanel.ts";
import { TeamMembersContainer } from "#/features/TeamMembersContainer.tsx";

import styles from "#/App.module.css";

export const App = () => {
  const teamOpen = useAtomValue(teamPanelOpenAtom);
  const palette = useAtomValue(gameStatusAtom).core.palette;
  const resources = useAtomValue(iconResourceItemsAtom);
  return (
    <IconResourcesContext value={resources}>
      <div className={styles.root} style={paletteStyleOf(palette.map(({ color }) => color))}>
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
    </IconResourcesContext>
  );
};
