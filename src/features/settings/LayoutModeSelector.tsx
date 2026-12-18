import { useAtom } from "jotai";
import {
  Dices,
  LayoutDashboard,
  LayoutGrid,
  LayoutTemplate,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import type { LayoutMode } from "#/app/statusEdits.ts";
import { IconField } from "#/core/ui/IconField.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { layoutModeAtom } from "#/features/store/layoutMode.ts";
import { SettingsViews } from "#/features/views/SettingsViews.tsx";
import { settingsMessages } from "#/messages/settings.ts";

const MODES: readonly { value: LayoutMode; label: string; Icon: LucideIcon }[] = [
  { value: "normal", label: settingsMessages.layoutMode.normal, Icon: LayoutGrid },
  { value: "random-square", label: settingsMessages.layoutMode.randomSquare, Icon: Dices },
  { value: "random", label: settingsMessages.layoutMode.random, Icon: LayoutDashboard },
  { value: "shape", label: settingsMessages.layoutMode.shape, Icon: Shapes },
];

export const LayoutModeSelector = (): ReactNode => {
  const [mode, setMode] = useAtom(layoutModeAtom);
  return (
    <>
      <IconField Icon={LayoutTemplate} label={settingsMessages.layoutMode.label}>
        <SegmentedControl
          label={settingsMessages.layoutMode.label}
          options={MODES}
          value={mode}
          onChange={setMode}
        />
      </IconField>
      {mode === "shape" && <SettingsViews slot="layout" />}
    </>
  );
};
