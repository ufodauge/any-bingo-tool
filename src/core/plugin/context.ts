import type { Atom, WritableAtom } from "jotai";
import { useAtomValue } from "jotai";
import { createContext, useContext } from "react";

import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";

export type ActiveToolAtom = WritableAtom<string | undefined, [string | undefined], void>;

export type IconItem = { readonly id: string; readonly url: string; readonly label?: string };
export type IconItemsAtom = Atom<readonly IconItem[]>;

export type RegistryValue = {
  readonly pluginsAtom: Atom<readonly ErasedPlugin[]>;
  readonly activeToolAtom: ActiveToolAtom;
  readonly iconItemsAtom: IconItemsAtom;
};

export const RegistryContext = createContext<RegistryValue | undefined>(undefined);

const useRegistry = (): RegistryValue => {
  const value = useContext(RegistryContext);
  if (value === undefined) {
    throw Error("RegistryProvider is missing");
  }
  return value;
};

export const usePlugins = (): readonly ErasedPlugin[] => useAtomValue(useRegistry().pluginsAtom);

export const useActiveToolAtom = (): ActiveToolAtom => useRegistry().activeToolAtom;

export const useIconItemsAtom = (): IconItemsAtom => useRegistry().iconItemsAtom;
