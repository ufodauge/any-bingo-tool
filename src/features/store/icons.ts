import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { iconResourceItemsAtom } from "#/features/store/iconResource.ts";

export type IconConfig = {
  pathImage: string;
  enabled: boolean;
  required: boolean;
  weight: number;
};

export type IconConfigWithResource = IconConfig & {
  url: string;
  label: string;
};

const DEFAULT_WEIGHT = 1;

const createDefaultIconConfig = (pathImage: string): IconConfig => ({
  pathImage,
  enabled: true,
  required: false,
  weight: DEFAULT_WEIGHT,
});

export const isDefaultIconConfig = (config: IconConfig): boolean =>
  config.enabled && !config.required && config.weight === DEFAULT_WEIGHT;

const storedIconConfigsAtom = atomWithStorage<IconConfig[]>("icons:config", [], undefined, {
  getOnInit: true,
});

export const iconConfigsAtom = atom(
  (get) => {
    const stored = new Map(get(storedIconConfigsAtom).map((config) => [config.pathImage, config]));
    return get(iconResourceItemsAtom).map(
      (item) => stored.get(item.id) ?? createDefaultIconConfig(item.id),
    );
  },
  (get, set, update: (prev: IconConfig[]) => IconConfig[]) => {
    set(storedIconConfigsAtom, update(get(iconConfigsAtom)));
  },
);

export const resetIconConfigsAtom = atom(null, (get, set) => {
  set(
    storedIconConfigsAtom,
    get(iconResourceItemsAtom).map((item) => createDefaultIconConfig(item.id)),
  );
});

export const iconConfigsWithResourceAtom = atom((get) => {
  const items = new Map(get(iconResourceItemsAtom).map((item) => [item.id, item]));
  return get(iconConfigsAtom).flatMap((config) => {
    const item = items.get(config.pathImage);
    if (!item) {
      return [];
    }
    return [{ ...config, url: item.url, label: item.label ?? item.id }];
  });
});
