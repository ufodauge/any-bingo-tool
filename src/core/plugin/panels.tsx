import { Fragment, type ReactNode } from "react";

import { usePlugins } from "#/core/plugin/context.tsx";
import type { BoardSlotProps, SettingsGroup } from "#/core/plugin/definePlugin.ts";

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
