import { useAtom } from "jotai";

import { THEMES, themeAtom, type ThemeSetting } from "#/features/store/theme.ts";

const ITEM_CLASS =
  "tooltip border-base-content/30 grid h-9 w-14 cursor-pointer place-items-center rounded-lg border-2 p-0";

const Dots = () => (
  <span className="flex gap-0.5">
    <span className="bg-primary size-2.5 rounded-full" />
    <span className="bg-secondary size-2.5 rounded-full" />
    <span className="bg-accent size-2.5 rounded-full" />
  </span>
);

const LIGHT_AND_DARK_DEFAULTS = ["pastel", "dracula"] as const;

const SystemThemeSwatch = () => (
  <span className="grid size-full grid-cols-2 overflow-hidden rounded-md">
    {LIGHT_AND_DARK_DEFAULTS.map((theme) => (
      <span key={theme} data-theme={theme} className="bg-base-100 grid place-items-center">
        <span className="bg-primary size-2.5 rounded-full" />
      </span>
    ))}
  </span>
);

const ThemeSwatch = ({ theme }: { theme: string }) => (
  <span data-theme={theme} className="bg-base-100 grid size-full place-items-center rounded-md">
    <Dots />
  </span>
);

export const ThemePicker = () => {
  const [theme, setTheme] = useAtom(themeAtom);

  const select = (value: ThemeSetting) => (
    <button
      key={value}
      type="button"
      aria-label={value}
      aria-pressed={theme === value}
      data-tip={value}
      className={`${ITEM_CLASS} ${theme === value ? "ring-primary ring-2 ring-offset-1" : ""}`}
      onClick={() => setTheme(value)}
    >
      {value === "system" ? <SystemThemeSwatch /> : <ThemeSwatch theme={value} />}
    </button>
  );

  return <div className="flex flex-wrap gap-2">{(["system", ...THEMES] as const).map(select)}</div>;
};
