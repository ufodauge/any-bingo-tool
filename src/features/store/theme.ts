import { atom, type createStore } from "jotai";
import { atomWithStorage } from "jotai/utils";

// src/index.css の daisyUI の themes と揃える (system は OS の配色設定に従う = data-theme を付けない)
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

// NOTE: index.html の先頭のインラインスクリプトが同じキーを読んで初回描画前に適用している
export const THEME_STORAGE_KEY = "theme";

// テーマは閲覧者ごとの好みなので URL の状態ではなく localStorage にだけ保存する
const rawThemeAtom = atomWithStorage<string>(THEME_STORAGE_KEY, "system", undefined, {
  getOnInit: true,
});

const isThemeName = (value: unknown): value is ThemeName =>
  (THEMES as readonly string[]).includes(value as string);

export const themeAtom = atom(
  (get): ThemeSetting => {
    const value = get(rawThemeAtom);
    return isThemeName(value) ? value : "system";
  },
  (_get, set, value: ThemeSetting) => {
    set(rawThemeAtom, value);
  },
);

// 選択中のテーマを <html data-theme> に反映する (system のときは属性を外して OS の配色に任せる)。
// テーマはアプリ全体で 1 つの状態なので React の外で store を購読する。
// 初回描画前に同期で適用するため、React のマウント後に effect で反映するときのちらつきがない
// (index.html のインラインスクリプトと合わせて、読み込み直後から正しいテーマになる)。
// 戻り値は購読の解除関数 (HMR で再実行されるときに二重登録しないため)。
export const startThemeSync = (store: ReturnType<typeof createStore>): (() => void) => {
  const apply = () => {
    const theme = store.get(themeAtom);
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
  };
  apply();
  return store.sub(themeAtom, apply);
};
