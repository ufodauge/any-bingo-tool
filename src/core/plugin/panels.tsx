import { Fragment, type ReactNode } from "react";

import { usePlugins } from "./context";
import type { BoardSlotProps, SettingsGroup } from "./definePlugin";

// プラグインが寄与する panels を、画面の枠の決まった位置に並べる。
// 枠のレイアウト (どの div の中か) は呼び出し側が持ち、ここは中身だけを registry の並びで出す

export const BoardHeaderPanels = (props: BoardSlotProps): ReactNode => {
  const plugins = usePlugins();
  return plugins.map((plugin) => {
    const Panel = plugin.panels?.BoardHeader;
    return Panel && <Panel key={plugin.id} {...props} />;
  });
};

export const TeamColumnPanels = ({ teamIndex }: { teamIndex: number }): ReactNode => {
  const plugins = usePlugins();
  return plugins.map((plugin) => {
    const Panel = plugin.panels?.TeamColumn;
    return Panel && <Panel key={plugin.id} teamIndex={teamIndex} />;
  });
};

export const SettingsPanels = ({ group }: { group: SettingsGroup }): ReactNode => {
  const plugins = usePlugins();
  return plugins.map((plugin) => {
    const Panel = plugin.panels?.Settings;
    return (
      Panel &&
      plugin.panels?.settingsGroup === group && (
        <Fragment key={plugin.id}>
          <Panel />
        </Fragment>
      )
    );
  });
};
