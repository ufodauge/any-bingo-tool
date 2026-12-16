import type { AnyPluginDefinition } from "@any-bingo/contract/plugin.ts";
import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";
import { watchWasmPluginHealth, wasmPluginHealthOf } from "@any-bingo/wasm-host/health.ts";
import { loadWasmPlugin } from "@any-bingo/wasm-host/load.ts";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { BUILTIN_PLUGINS } from "#/app/plugins.ts";
import { externalPluginsAtom } from "#/app/registry.ts";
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
): Promise<Result<AnyPluginDefinition, Error>> => {
  const bytes = await fetchBytes(url, signal);
  return bytes.ok ? loadWasmPlugin(bytes.value, { usedTags }) : bytes;
};

const tagsOf = (plugins: readonly AnyPluginDefinition[]): number[] =>
  plugins.flatMap((plugin) => (plugin.tag === undefined ? [] : [plugin.tag]));

const BUILTIN_TAGS = tagsOf(BUILTIN_PLUGINS);

const watchHealth = (
  store: Store,
  url: string,
  plugin: AnyPluginDefinition,
  signal: AbortSignal,
): void => {
  const report = (health: ReturnType<typeof wasmPluginHealthOf>) => {
    if (health.kind === "halted") {
      store.set(externalPluginStatusesAtom, (statuses) => ({
        ...statuses,
        [url]: { status: "error", message: health.reason },
      }));
    }
  };
  report(wasmPluginHealthOf(plugin));
  const stop = watchWasmPluginHealth(plugin, report);
  signal.addEventListener("abort", stop, { once: true });
};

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
    if (result.ok) watchHealth(store, url, result.value, signal);
    return result.ok ? [...plugins, result.value] : plugins;
  }, Promise.resolve<readonly AnyPluginDefinition[]>([]));
  if (!signal.aborted) store.set(externalPluginsAtom, loaded);
};

export const startExternalPluginLoading = (store: Store): (() => void) =>
  startReloadOnChange(store, externalPluginUrlsAtom, (urls, signal) => {
    void loadAll(store, urls, signal);
  });
