import { atom, type createStore } from "jotai";
import { atomWithStorage } from "jotai/utils";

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

// 直近成功した取得結果。次回起動時はfetch完了を待たずに表示できるようにするためのキャッシュ
const cachedIconResourceItemsAtom = atomWithStorage<IconResourceItem[]>(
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

export const iconResourceItemsAtom = atom((get) => get(cachedIconResourceItemsAtom));

export const loadIconResourceAtom = atom(
  null,
  async (_get, set, url: string, signal?: AbortSignal) => {
    set(iconResourceStatusAtom, { status: "loading" });
    try {
      const resourceUrl = new URL(url, location.href).href;
      const res = await fetch(resourceUrl, { signal });
      if (!res.ok) {
        throw new Error(`リソースの取得に失敗しました（HTTP ${res.status}）`);
      }
      const json = (await res.json()) as IconResourceJson;
      // 中断済み (URL が変わった等) なら、古い結果で状態を上書きしない
      if (signal?.aborted) return;
      if (!Array.isArray(json.icons)) {
        throw new Error('形式が不正です（"icons" が配列ではありません）');
      }
      const items = json.icons.map((icon, index) => {
        if (!icon.url) {
          throw new Error(`${index}番目の要素に "url" がありません`);
        }
        return {
          id: icon.id ?? icon.url,
          url: new URL(icon.url, resourceUrl).href,
          label: icon.label,
        };
      });
      if (items.length === 0) {
        throw new Error("アイコンが1件もありません");
      }

      set(cachedIconResourceItemsAtom, items);
      set(iconResourceStatusAtom, { status: "ready", count: items.length });
    } catch (e) {
      if (signal?.aborted) return;
      set(iconResourceStatusAtom, {
        status: "error",
        message: e instanceof Error ? e.message : String(e),
      });
    }
  },
);

// アイコンリソースの読み込みはアプリ全体で 1 つの処理なので React の外で行う。
// 起動時に読み込みを始め、URL が変わったら前回の取得を中断して読み直す。
// キャッシュ (localStorage) は atom の初期値として即座に描画に使われるので、fetch の完了は待たない。
// 戻り値は購読の解除関数 (進行中の取得も中断する)。
export const startIconResourceLoading = (store: ReturnType<typeof createStore>): (() => void) => {
  let controller: AbortController | undefined;
  const load = () => {
    controller?.abort();
    controller = new AbortController();
    void store.set(loadIconResourceAtom, store.get(iconResourceUrlAtom), controller.signal);
  };
  load();
  const unsub = store.sub(iconResourceUrlAtom, load);
  return () => {
    unsub();
    controller?.abort();
  };
};
