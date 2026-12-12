import { useAtomValue } from "jotai";

import { SettingsPanels } from "#/core/plugin/panels.tsx";
import { SettingsGroup } from "#/features/common/SettingsGroup.tsx";
import { IconResourceUrlInput } from "#/features/icons/IconResourceUrlInput.tsx";
import { OpenEditIconsButton } from "#/features/icons/OpenEditIconsButton.tsx";
import { ExternalPluginEditor } from "#/features/settings/ExternalPluginEditor.tsx";
import { GridSizeSelector } from "#/features/settings/GridSizeSelector.tsx";
import { LayoutModeSelector } from "#/features/settings/LayoutModeSelector.tsx";
import { KeepMarksOnSeedChangeToggle } from "#/features/settings/KeepMarksOnSeedChangeToggle.tsx";
import { MarkerColorSetters } from "#/features/settings/MarkerColorSetters.tsx";
import { PluginToggles } from "#/features/settings/PluginToggles.tsx";
import { SampleRandomizedCopyToggle } from "#/features/settings/SampleRandomizedCopyToggle.tsx";
import { SeedScopeToggle } from "#/features/settings/SeedScopeToggle.tsx";
import { ThemePicker } from "#/features/settings/ThemePicker.tsx";
import { useSetMarkerColors } from "#/features/store/colors/colors.ts";
import { layoutModeAtom } from "#/features/store/layoutMode.ts";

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
