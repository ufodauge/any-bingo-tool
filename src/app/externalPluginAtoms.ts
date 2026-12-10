import { atom } from "jotai";

import type { ErasedPlugin } from "../core/plugin/definePlugin";
import { codecPlugins } from "./codecRegistry";

export const externalPluginsAtom = atom<readonly ErasedPlugin[]>([]);

export const codecPluginsAtom = atom<readonly ErasedPlugin[]>((get) => [
  ...codecPlugins,
  ...get(externalPluginsAtom),
]);
