import { createRegistry, type Registry } from "@any-bingo/engine/registry.ts";
import { atom } from "jotai";

import { BUILTIN_PLUGINS, LAYOUT_NORMAL_ID } from "#/app/plugins.ts";

const builtinResult = createRegistry({
  plugins: BUILTIN_PLUGINS,
  defaultLayoutId: LAYOUT_NORMAL_ID,
});

if (!builtinResult.ok) throw builtinResult.error;

export const builtinRegistry: Registry = builtinResult.value;

export const registryAtom = atom((): Registry => builtinRegistry);
