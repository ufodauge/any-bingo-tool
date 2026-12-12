import { atom } from "jotai";

import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";
import { codecPlugins } from "#/app/codecRegistry.ts";

export const externalPluginsAtom = atom<readonly ErasedPlugin[]>([]);

export const codecPluginsAtom = atom<readonly ErasedPlugin[]>((get) => [
  ...codecPlugins,
  ...get(externalPluginsAtom),
]);
