import type { Atom, WritableAtom } from "jotai";
import { createContext, useContext, type ReactNode } from "react";

import type { ErasedPlugin } from "./definePlugin";

// core は app の registry を import できないので、プラグインの並びと選択中のツールの atom は
// アプリの根で React context に載せて渡す

export type ActiveToolAtom = WritableAtom<string | undefined, [string], void>;

/** アイコンリソースの 1 件。状態は「リソースの何番目か」で参照するので、並びがそのまま番号になる */
export type IconItem = { readonly id: string; readonly url: string; readonly label?: string };
export type IconItemsAtom = Atom<readonly IconItem[]>;

type RegistryValue = {
  readonly plugins: readonly ErasedPlugin[];
  readonly activeToolAtom: ActiveToolAtom;
  /** アイコンリソース。core は features の atom を import できないので、ここから渡す */
  readonly iconItemsAtom: IconItemsAtom;
};

const RegistryContext = createContext<RegistryValue | undefined>(undefined);

export const RegistryProvider = ({
  plugins,
  activeToolAtom,
  iconItemsAtom,
  children,
}: RegistryValue & { children: ReactNode }): ReactNode => (
  <RegistryContext value={{ plugins, activeToolAtom, iconItemsAtom }}>{children}</RegistryContext>
);

const useRegistry = (): RegistryValue => {
  const value = useContext(RegistryContext);
  if (value === undefined) {
    throw new Error("RegistryProvider is missing");
  }
  return value;
};

export const usePlugins = (): readonly ErasedPlugin[] => useRegistry().plugins;

export const useActiveToolAtom = (): ActiveToolAtom => useRegistry().activeToolAtom;

export const useIconItemsAtom = (): IconItemsAtom => useRegistry().iconItemsAtom;
