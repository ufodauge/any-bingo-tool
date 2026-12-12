import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import type { Store } from "#/features/store/startReloadOnChange.ts";

const THEME_SETTINGS = ["system", "light", "dark"] as const;

export type ThemeSetting = (typeof THEME_SETTINGS)[number];

const THEME_STORAGE_KEY = "theme";

const localOnlyThemeAtom = atomWithStorage<string>(THEME_STORAGE_KEY, "system", undefined, {
  getOnInit: true,
});

const isThemeSetting = (value: unknown): value is ThemeSetting =>
  (THEME_SETTINGS as readonly unknown[]).includes(value);

export const themeAtom = atom(
  (get): ThemeSetting => {
    const value = get(localOnlyThemeAtom);
    return isThemeSetting(value) ? value : "system";
  },
  (_get, set, value: ThemeSetting) => {
    set(localOnlyThemeAtom, value);
  },
);

export const startThemeSync = (store: Store): (() => void) => {
  const apply = () => {
    const theme = store.get(themeAtom);
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
  };
  apply();
  return store.sub(themeAtom, apply);
};
