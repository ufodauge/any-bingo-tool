import { useAtomValue } from "jotai";

import { SettingsPanels } from "#/core/plugin/panels.tsx";
import { DialogTitle } from "#/core/ui/DialogTitle.tsx";
import { Group } from "#/core/ui/Group.tsx";
import { IconResourceUrlInput } from "#/features/icons/IconResourceUrlInput.tsx";
import { OpenEditIconsButton } from "#/features/icons/OpenEditIconsButton.tsx";
import { ExternalPluginEditor } from "#/features/settings/ExternalPluginEditor.tsx";
import { GridSizeSelector } from "#/features/settings/GridSizeSelector.tsx";
import { KeepMarksOnSeedChangeToggle } from "#/features/settings/KeepMarksOnSeedChangeToggle.tsx";
import { LayoutModeSelector } from "#/features/settings/LayoutModeSelector.tsx";
import { MarkerColorSetters } from "#/features/settings/MarkerColorSetters.tsx";
import { PluginToggles } from "#/features/settings/PluginToggles.tsx";
import { SampleRandomizedCopyToggle } from "#/features/settings/SampleRandomizedCopyToggle.tsx";
import { SeedScopeToggle } from "#/features/settings/SeedScopeToggle.tsx";
import { ThemePicker } from "#/features/settings/ThemePicker.tsx";
import { layoutModeAtom } from "#/features/store/layoutMode.ts";

import styles from "#/features/SettingsForm.module.css";

export const SettingsForm = () => {
  const layoutMode = useAtomValue(layoutModeAtom);
  const showsSquareSizeSelector = layoutMode !== "shape";

  return (
    <div className={styles.form}>
      <DialogTitle>設定</DialogTitle>

      <Group legend="盤面">
        <LayoutModeSelector />
        {showsSquareSizeSelector && <GridSizeSelector />}
        <SettingsPanels group="grid" />
        <SampleRandomizedCopyToggle />
      </Group>

      <Group legend="シード">
        <SeedScopeToggle />
        <KeepMarksOnSeedChangeToggle />
      </Group>

      <Group legend="機能">
        <PluginToggles />
      </Group>

      <Group legend="外部プラグイン">
        <ExternalPluginEditor />
      </Group>

      <Group legend="表示">
        <ThemePicker />
      </Group>

      <Group legend="アイコン">
        <IconResourceUrlInput />
        <OpenEditIconsButton />
      </Group>

      <Group legend="色">
        <MarkerColorSetters />
      </Group>
    </div>
  );
};
