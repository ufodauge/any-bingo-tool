import { useAtom } from "jotai";
import { Monitor, Moon, Sun } from "lucide-react";

import { Field } from "#/core/ui/Field.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { themeAtom, type ThemeSetting } from "#/features/store/theme.ts";
import { settingsMessages } from "#/messages/settings.ts";

const OPTIONS = [
  { value: "system", label: settingsMessages.theme.system, Icon: Monitor },
  { value: "light", label: settingsMessages.theme.light, Icon: Sun },
  { value: "dark", label: settingsMessages.theme.dark, Icon: Moon },
] as const satisfies readonly { value: ThemeSetting; label: string; Icon: typeof Sun }[];

export const ThemePicker = () => {
  const [theme, setTheme] = useAtom(themeAtom);
  return (
    <Field label={settingsMessages.theme.label} group>
      <SegmentedControl
        label={settingsMessages.theme.label}
        options={OPTIONS}
        value={theme}
        onChange={setTheme}
      />
    </Field>
  );
};
