import { atom } from "jotai";

import { codecPlugins } from "#/app/codecRegistry.ts";
import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";

export const externalPluginsAtom = atom<readonly ErasedPlugin[]>([]);

export const codecPluginsAtom = atom<readonly ErasedPlugin[]>((get) => [
  ...codecPlugins,
  ...get(externalPluginsAtom),
]);
