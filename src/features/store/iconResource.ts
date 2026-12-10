import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

import { err, ok, type Result } from "../../libs/result";
import { startReloadOnChange, type Store } from "./startReloadOnChange";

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
    return err('形式が不正です（"icons" が配列ではありません）');
  }
  const missingUrlIndex = json.icons.findIndex((icon) => !icon.url);
  if (missingUrlIndex !== -1) {
    return err(`${missingUrlIndex}番目の要素に "url" がありません`);
  }
  if (json.icons.length === 0) {
    return err("アイコンが1件もありません");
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

export const loadIconResourceAtom = atom(
  null,
  async (_get, set, url: string, signal?: AbortSignal) => {
    const reportError = (message: string) => {
      if (signal?.aborted) return;
      set(iconResourceStatusAtom, { status: "error", message });
    };
    set(iconResourceStatusAtom, { status: "loading" });
    try {
      const resourceUrl = new URL(url, location.href).href;
      const res = await fetch(resourceUrl, { signal });
      if (!res.ok) {
        return reportError(`リソースの取得に失敗しました（HTTP ${res.status}）`);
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
  },
);

export const startIconResourceLoading = (store: Store): (() => void) =>
  startReloadOnChange(store, iconResourceUrlAtom, (url, signal) => {
    void store.set(loadIconResourceAtom, url, signal);
  });
