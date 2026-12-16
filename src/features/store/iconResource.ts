import { err, ok, type Result } from "@any-bingo/contract/util/result.ts";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { startReloadOnChange, type Store } from "#/features/store/startReloadOnChange.ts";
import { iconsMessages } from "#/messages/icons.ts";

export type IconResourceItem = {
  id: string;
  url: string;
  label?: string;
};

type IconResourceJson = {
  icons: { id?: string; url: string; label?: string }[];
};

const baseUrl = import.meta.env.BASE_URL.endsWith("/")
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export const DEFAULT_ICON_RESOURCE_URL = `${baseUrl}icons.json`;

export const iconResourceUrlAtom = atomWithStorage<string>(
  "icons:resource-url",
  DEFAULT_ICON_RESOURCE_URL,
  undefined,
  { getOnInit: true },
);

const lastSuccessfulIconResourceItemsAtom = atomWithStorage<IconResourceItem[]>(
  "icons:resource-cache",
  [],
  undefined,
  { getOnInit: true },
);

export type IconResourceStatus =
  | { status: "loading" }
  | { status: "ready"; count: number }
  | { status: "error"; message: string };

export const iconResourceStatusAtom = atom<IconResourceStatus>({
  status: "loading",
});

export const iconResourceItemsAtom = atom((get) => get(lastSuccessfulIconResourceItemsAtom));

const parseIconResource = (
  json: IconResourceJson,
  resourceUrl: string,
): Result<IconResourceItem[], Error> => {
  if (!Array.isArray(json.icons)) {
    return err(iconsMessages.resource.invalidFormat);
  }
  const missingUrlIndex = json.icons.findIndex((icon) => !icon.url);
  if (missingUrlIndex !== -1) {
    return err(iconsMessages.resource.missingUrl(missingUrlIndex));
  }
  if (json.icons.length === 0) {
    return err(iconsMessages.resource.noIcons);
  }
  return ok(
    json.icons.map((icon) => ({
      id: icon.id ?? icon.url,
      url: new URL(icon.url, resourceUrl).href,
      label: icon.label,
    })),
  );
};

const errorMessageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

const loadIconResourceAtom = atom(null, async (_get, set, url: string, signal?: AbortSignal) => {
  const reportError = (message: string) => {
    if (signal?.aborted) return;
    set(iconResourceStatusAtom, { status: "error", message });
  };
  set(iconResourceStatusAtom, { status: "loading" });
  try {
    const resourceUrl = new URL(url, location.href).href;
    const res = await fetch(resourceUrl, { signal });
    if (!res.ok) {
      return reportError(iconsMessages.resource.fetchFailed(res.status));
    }
    const json = (await res.json()) as IconResourceJson;
    if (signal?.aborted) return;
    const parsed = parseIconResource(json, resourceUrl);
    if (!parsed.ok) {
      return reportError(parsed.error.message);
    }
    set(lastSuccessfulIconResourceItemsAtom, parsed.value);
    set(iconResourceStatusAtom, { status: "ready", count: parsed.value.length });
  } catch (error) {
    reportError(errorMessageOf(error));
  }
});

export const startIconResourceLoading = (store: Store): (() => void) =>
  startReloadOnChange(store, iconResourceUrlAtom, (url, signal) => {
    void store.set(loadIconResourceAtom, url, signal);
  });
