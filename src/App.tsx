import { Header } from "#/features/Header.tsx";
import { MainBoardContainer } from "#/features/MainBoardContainer.tsx";
import { TeamMembersContainer } from "#/features/TeamMembersContainer.tsx";

export const App = () => {
  return (
    <div className="app-root">
      <div className="app-layout">
        <div className="app-header min-w-0 p-2">
          <Header />
        </div>
        <div className="app-board min-h-0 min-w-0">
          <MainBoardContainer />
        </div>
        <div className="app-team min-h-0 min-w-0 overflow-hidden">
          <TeamMembersContainer />
        </div>
      </div>
    </div>
  );
};
