import type { AnyPluginDefinition, PluginId } from "@any-bingo/contract/plugin.ts";
import type { LocalPersistence } from "@any-bingo/contract/state.ts";
import { atom } from "jotai";

import { registryAtom } from "#/app/registry.ts";
import { parseJsonOrUndefined } from "#/core/util/json.ts";
import type { StringBackend } from "#/core/util/storage.ts";

const LOCAL_KEY_PREFIX = "plugin-local:";

const keyOf = (plugin: AnyPluginDefinition): string => `${LOCAL_KEY_PREFIX}${plugin.id}`;

const backendOf = (persistence: LocalPersistence): StringBackend | undefined => {
  try {
    if (typeof window === "undefined") return undefined;
    return persistence === "device" ? window.localStorage : window.sessionStorage;
  } catch {
    return undefined;
  }
};

const readStored = (plugin: AnyPluginDefinition): unknown => {
  const decl = plugin.local;
  if (decl === undefined) return undefined;
  try {
    const raw = backendOf(decl.persistence)?.getItem(keyOf(plugin)) ?? null;
    const json = raw === null ? undefined : parseJsonOrUndefined(raw);
    return (json === undefined ? undefined : decl.accept(json)) ?? decl.empty();
  } catch {
    return decl.empty();
  }
};

const writeStored = (plugin: AnyPluginDefinition, value: unknown): void => {
  const decl = plugin.local;
  if (decl === undefined) return;
  try {
    backendOf(decl.persistence)?.setItem(keyOf(plugin), JSON.stringify(value));
  } catch {
    return;
  }
};

export type LocalStates = ReadonlyMap<PluginId, unknown>;

const storedLocalsAtom = atom((get): LocalStates => {
  const { plugins } = get(registryAtom);
  return new Map(
    plugins.flatMap((plugin): [PluginId, unknown][] =>
      plugin.local === undefined ? [] : [[plugin.id, readStored(plugin)]],
    ),
  );
});

const writtenLocalsAtom = atom<LocalStates>(new Map());

export const localStatesAtom = atom(
  (get): LocalStates => new Map([...get(storedLocalsAtom), ...get(writtenLocalsAtom)]),
);

export const commitLocalsAtom = atom(null, (get, set, next: LocalStates) => {
  const current = get(localStatesAtom);
  const { plugins } = get(registryAtom);
  const changed = plugins.filter(
    (plugin) => next.has(plugin.id) && next.get(plugin.id) !== current.get(plugin.id),
  );
  if (changed.length === 0) return;
  for (const plugin of changed) writeStored(plugin, next.get(plugin.id));
  set(
    writtenLocalsAtom,
    new Map([...get(writtenLocalsAtom), ...changed.map((p) => [p.id, next.get(p.id)] as const)]),
  );
});
