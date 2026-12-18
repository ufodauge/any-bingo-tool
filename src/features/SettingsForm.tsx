import { useAtomValue } from "jotai";
import { CloudDownload, Palette, Plug, Puzzle, SunMoon, Sprout } from "lucide-react";

import { DialogTitle } from "#/core/ui/DialogTitle.tsx";
import { Disclosure } from "#/core/ui/Disclosure.tsx";
import { IconResourceUrlInput } from "#/features/icons/IconResourceUrlInput.tsx";
import { OpenEditIconsButton } from "#/features/icons/OpenEditIconsButton.tsx";
import { EmptyContentsToggle } from "#/features/settings/EmptyContentsToggle.tsx";
import { ExternalPluginEditor } from "#/features/settings/ExternalPluginEditor.tsx";
import { GridSizeSelector } from "#/features/settings/GridSizeSelector.tsx";
import { KeepMarksOnSeedChangeToggle } from "#/features/settings/KeepMarksOnSeedChangeToggle.tsx";
import { LayoutModeSelector } from "#/features/settings/LayoutModeSelector.tsx";
import { MarkerColorSetters } from "#/features/settings/MarkerColorSetters.tsx";
import { PluginToggles } from "#/features/settings/PluginToggles.tsx";
import { RuleSelector } from "#/features/settings/RuleSelector.tsx";
import { SampleRandomizedCopyToggle } from "#/features/settings/SampleRandomizedCopyToggle.tsx";
import { SeedScopeToggle } from "#/features/settings/SeedScopeToggle.tsx";
import { ThemePicker } from "#/features/settings/ThemePicker.tsx";
import { layoutModeAtom } from "#/features/store/layoutMode.ts";
import { settingsMessages } from "#/messages/settings.ts";

import styles from "#/features/SettingsForm.module.css";

export const SettingsForm = () => {
  const layoutMode = useAtomValue(layoutModeAtom);
  const showsSquareSizeSelector = layoutMode !== "shape";

  return (
    <div className={styles.form}>
      <DialogTitle>{settingsMessages.title}</DialogTitle>

      <section className={styles.board}>
        <LayoutModeSelector />
        {showsSquareSizeSelector && <GridSizeSelector />}
        <RuleSelector />
        <div className={styles.toggles}>
          <SampleRandomizedCopyToggle />
          <EmptyContentsToggle />
          <OpenEditIconsButton />
        </div>
      </section>

      <div className={styles.folds}>
        <Disclosure Icon={Sprout} label={settingsMessages.groups.seed}>
          <div className={styles.toggles}>
            <SeedScopeToggle />
            <KeepMarksOnSeedChangeToggle />
          </div>
        </Disclosure>

        <Disclosure Icon={Puzzle} label={settingsMessages.groups.features}>
          <PluginToggles />
        </Disclosure>

        <Disclosure Icon={Plug} label={settingsMessages.groups.externalPlugins}>
          <ExternalPluginEditor />
        </Disclosure>

        <Disclosure Icon={SunMoon} label={settingsMessages.groups.display}>
          <ThemePicker />
        </Disclosure>

        <Disclosure Icon={CloudDownload} label={settingsMessages.groups.iconSource}>
          <IconResourceUrlInput />
        </Disclosure>

        <Disclosure Icon={Palette} label={settingsMessages.groups.colors}>
          <MarkerColorSetters />
        </Disclosure>
      </div>
    </div>
  );
};
