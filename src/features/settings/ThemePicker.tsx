import { useAtom } from "jotai";
import { Monitor, Moon, Sun } from "lucide-react";

import { Field } from "#/core/ui/Field.tsx";
import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { themeAtom, type ThemeSetting } from "#/features/store/theme.ts";

const OPTIONS = [
  { value: "system", label: "システム", Icon: Monitor },
  { value: "light", label: "ライト", Icon: Sun },
  { value: "dark", label: "ダーク", Icon: Moon },
] as const satisfies readonly { value: ThemeSetting; label: string; Icon: typeof Sun }[];

export const ThemePicker = () => {
  const [theme, setTheme] = useAtom(themeAtom);
  return (
    <Field label="テーマ" group>
      <SegmentedControl label="テーマ" options={OPTIONS} value={theme} onChange={setTheme} />
    </Field>
  );
};
