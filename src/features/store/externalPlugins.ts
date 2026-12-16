import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { codecPlugins } from "#/app/codecRegistry.ts";
import { externalPluginsAtom } from "#/app/externalPluginAtoms.ts";
import { createWasmPlugin } from "#/app/wasmPlugin.ts";
import type { ErasedPlugin } from "#/core/plugin/definePlugin.ts";
import { startReloadOnChange, type Store } from "#/features/store/startReloadOnChange.ts";

export type ExternalPluginStatus =
  | { status: "loading" }
  | { status: "ready"; id: string }
  | { status: "error"; message: string };

export const externalPluginUrlsAtom = atomWithStorage(
  "plugins:external-urls",
  [] as string[],
  undefined,
  { getOnInit: true },
);

export const externalPluginStatusesAtom = atom<Readonly<Record<string, ExternalPluginStatus>>>({});

export const addExternalPluginUrlAtom = atom(null, (get, set, url: string) => {
  const trimmed = url.trim();
  const urls = get(externalPluginUrlsAtom);
  if (trimmed !== "" && !urls.includes(trimmed)) {
    set(externalPluginUrlsAtom, [...urls, trimmed]);
  }
});

export const removeExternalPluginUrlAtom = atom(null, (get, set, url: string) => {
  set(
    externalPluginUrlsAtom,
    get(externalPluginUrlsAtom).filter((u) => u !== url),
  );
});

const fetchBytes = async (url: string, signal: AbortSignal): Promise<Result<Uint8Array, Error>> => {
  try {
    const res = await fetch(new URL(url, location.href).href, { signal });
    return res.ok ? ok(new Uint8Array(await res.arrayBuffer())) : err(`HTTP ${res.status}`);
  } catch (error) {
    return err(error instanceof Error ? error : new Error(String(error)));
  }
};

const loadOne = async (
  url: string,
  usedTags: ReadonlySet<number>,
  signal: AbortSignal,
): Promise<Result<ErasedPlugin, Error>> => {
  const bytes = await fetchBytes(url, signal);
  return bytes.ok ? createWasmPlugin(bytes.value, usedTags) : bytes;
};

const tagsOf = (plugins: readonly ErasedPlugin[]): number[] =>
  plugins.flatMap((plugin) => (plugin.tag === undefined ? [] : [plugin.tag]));

const BUILTIN_TAGS = tagsOf(codecPlugins);

const loadAll = async (store: Store, urls: readonly string[], signal: AbortSignal) => {
  store.set(
    externalPluginStatusesAtom,
    Object.fromEntries(urls.map((url) => [url, { status: "loading" } as const])),
  );
  const loaded = await urls.reduce(async (previous, url) => {
    const plugins = await previous;
    const result = await loadOne(url, new Set([...BUILTIN_TAGS, ...tagsOf(plugins)]), signal);
    if (signal.aborted) return plugins;
    store.set(externalPluginStatusesAtom, (statuses) => ({
      ...statuses,
      [url]: result.ok
        ? { status: "ready", id: result.value.id }
        : { status: "error", message: result.error.message },
    }));
    return result.ok ? [...plugins, result.value] : plugins;
  }, Promise.resolve<readonly ErasedPlugin[]>([]));
  if (!signal.aborted) store.set(externalPluginsAtom, loaded);
};

export const startExternalPluginLoading = (store: Store): (() => void) =>
  startReloadOnChange(store, externalPluginUrlsAtom, (urls, signal) => {
    void loadAll(store, urls, signal);
  });
