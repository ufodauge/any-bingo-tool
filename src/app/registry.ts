import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { createRegistry, type Registry } from "@any-bingo/engine/registry.ts";
import { atom } from "jotai";

import { BUILTIN_PLUGINS, LAYOUT_NORMAL_ID } from "#/app/plugins.ts";

const registryOf = (plugins: readonly AnyPluginDefinition[]) =>
  createRegistry({ plugins, defaultLayoutId: LAYOUT_NORMAL_ID });

const builtinResult = registryOf(BUILTIN_PLUGINS);

if (!builtinResult.ok) throw builtinResult.error;

export const builtinRegistry: Registry = builtinResult.value;

export const externalPluginsAtom = atom<readonly AnyPluginDefinition[]>([]);

export const registryAtom = atom((get): Registry => {
  const external = get(externalPluginsAtom);
  if (external.length === 0) return builtinRegistry;
  const result = registryOf([...BUILTIN_PLUGINS, ...external]);
  if (result.ok) return result.value;
  console.error(result.error);
  return builtinRegistry;
});
