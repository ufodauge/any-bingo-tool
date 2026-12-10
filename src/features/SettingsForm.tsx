import { useAtomValue } from "jotai";

import { SettingsPanels } from "../core/plugin/panels";
import { SettingsGroup } from "./common/SettingsGroup";
import { IconResourceUrlInput } from "./icons/IconResourceUrlInput";
import { OpenEditIconsButton } from "./icons/OpenEditIconsButton";
import { ExternalPluginEditor } from "./settings/ExternalPluginEditor";
import { GridSizeSelector } from "./settings/GridSizeSelector";
import { LayoutModeSelector } from "./settings/LayoutModeSelector";
import { KeepMarksOnSeedChangeToggle } from "./settings/KeepMarksOnSeedChangeToggle";
import { MarkerColorSetters } from "./settings/MarkerColorSetters";
import { PluginToggles } from "./settings/PluginToggles";
import { SampleRandomizedCopyToggle } from "./settings/SampleRandomizedCopyToggle";
import { SeedScopeToggle } from "./settings/SeedScopeToggle";
import { ThemePicker } from "./settings/ThemePicker";
import { useSetMarkerColors } from "./store/colors/colors";
import { layoutModeAtom } from "./store/layoutMode";

const randomHexColor = () =>
  `#${Math.floor(Math.random() * 0x1000000)
    .toString(16)
    .padStart(6, "0")}`;

export const SettingsForm = () => {
  const setMarkerColors = useSetMarkerColors();
  const layoutMode = useAtomValue(layoutModeAtom);
  const showsSquareSizeSelector = layoutMode !== "shape";

  const addColor = () => {
    if (setMarkerColors({ action: "try-add", value: randomHexColor() }) === false) {
      console.error("failed to add color");
    }
  };

  return (
    <div className="grid gap-2">
      <h3 className="text-2xl font-bold">設定</h3>
      <div className="grid gap-2 px-4">
        <SettingsGroup legend="機能">
          <PluginToggles />
          <ExternalPluginEditor />
        </SettingsGroup>

        <SettingsGroup legend="テーマ">
          <ThemePicker />
        </SettingsGroup>

        <SettingsGroup legend="マス目の数" centered>
          {showsSquareSizeSelector && <GridSizeSelector />}
          <LayoutModeSelector />
          <SettingsPanels group="grid" />
          <SampleRandomizedCopyToggle />
        </SettingsGroup>

        <SettingsGroup legend="シード" centered>
          <SeedScopeToggle />
          <KeepMarksOnSeedChangeToggle />
        </SettingsGroup>

        <SettingsGroup legend="アイコンセットの読み込み元">
          <IconResourceUrlInput />
        </SettingsGroup>

        <SettingsGroup legend="出現する要素">
          <OpenEditIconsButton />
        </SettingsGroup>

        <SettingsGroup legend="マーカーの色設定">
          <MarkerColorSetters />
          <button className="btn btn-primary" onClick={addColor}>
            色を追加
          </button>
        </SettingsGroup>
      </div>
    </div>
  );
};
