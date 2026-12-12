import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import type { Store } from "#/features/store/startReloadOnChange.ts";

export const THEMES = [
  "pastel",
  "light",
  "cupcake",
  "retro",
  "nord",
  "dracula",
  "dark",
  "night",
  "synthwave",
  "forest",
] as const;

export type ThemeName = (typeof THEMES)[number];
export type ThemeSetting = ThemeName | "system";

const THEME_STORAGE_KEY = "theme";

const localOnlyThemeAtom = atomWithStorage<string>(THEME_STORAGE_KEY, "system", undefined, {
  getOnInit: true,
});

const isThemeName = (value: unknown): value is ThemeName =>
  (THEMES as readonly string[]).includes(value as string);

export const themeAtom = atom(
  (get): ThemeSetting => {
    const value = get(localOnlyThemeAtom);
    return isThemeName(value) ? value : "system";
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
