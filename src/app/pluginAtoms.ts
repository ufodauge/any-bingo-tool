import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import type { ErasedPlugin } from "../core/plugin/definePlugin";
import { gameStatusAtom } from "../core/state/gameStatus";
import {
  deriveEnabledPlugins,
  isChosenOn,
  pluginAvailabilities,
  type PluginOverrides,
} from "./enabledPlugins";
import { externalPluginsAtom } from "./externalPluginAtoms";
import { plugins as builtinPlugins } from "./registry";

export const allPluginsAtom = atom<readonly ErasedPlugin[]>((get) => [
  ...builtinPlugins,
  ...get(externalPluginsAtom),
]);

export const pluginOverridesAtom = atomWithStorage<PluginOverrides>(
  "plugins:overrides",
  {},
  undefined,
  { getOnInit: true },
);

const layoutTagAtom = atom((get) => get(gameStatusAtom).core.layoutTag);

const derivationInputAtom = atom((get) => ({
  plugins: get(allPluginsAtom),
  overrides: get(pluginOverridesAtom),
  layoutTag: get(layoutTagAtom),
}));

export const enabledPluginsAtom = atom<readonly ErasedPlugin[]>((get) =>
  deriveEnabledPlugins(get(derivationInputAtom)),
);

export const pluginAvailabilityAtom = atom((get) => pluginAvailabilities(get(derivationInputAtom)));

export const togglePluginAtom = atom(null, (get, set, id: string) => {
  const plugin = get(allPluginsAtom).find((p) => p.id === id);
  if (plugin === undefined) return;
  const overrides = get(pluginOverridesAtom);
  set(pluginOverridesAtom, { ...overrides, [id]: !isChosenOn(plugin, overrides) });
});
