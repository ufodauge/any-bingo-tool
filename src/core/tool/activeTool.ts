// 選択中のツール。localStorage には toolId だけを保存する
import { atomWithStorage } from "jotai/utils";

// jotai は SyncStorage を export していないので、必要な形だけ自分で書く
type SyncStorage<Value> = {
  getItem: (key: string, initialValue: Value) => Value;
  setItem: (key: string, newValue: Value) => void;
  removeItem: (key: string) => void;
};

export type StringBackend = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type ActiveToolOptions = {
  key: string;
  /** localStorage。無い環境 (テスト・SSR) では undefined */
  backend: StringBackend | undefined;
  /**
   * 新しいキーが無いときだけ読む、旧キーの値から toolId への読み替え。
   * 旧キーは書き換えも削除もしない (新しいキーを書いた時点でそちらが優先される)
   */
  readLegacy?: (read: (key: string) => string | null) => string | undefined;
};

/** 保存形式は JSON の文字列。壊れた値は未選択 (= 既定のツール) として扱う */
export const createToolIdStorage = ({
  backend,
  readLegacy,
}: Omit<ActiveToolOptions, "key">): SyncStorage<string | undefined> => ({
  getItem: (key, initialValue) => {
    if (backend === undefined) return initialValue;
    try {
      const raw = backend.getItem(key);
      if (raw !== null) {
        const value: unknown = JSON.parse(raw);
        return typeof value === "string" ? value : initialValue;
      }
      return readLegacy?.((legacyKey) => backend.getItem(legacyKey)) ?? initialValue;
    } catch {
      return initialValue;
    }
  },
  setItem: (key, value) => {
    if (value === undefined) {
      backend?.removeItem(key);
    } else {
      backend?.setItem(key, JSON.stringify(value));
    }
  },
  removeItem: (key) => backend?.removeItem(key),
});

/** undefined = 未選択 (collectTools の先頭のツール) */
export const createActiveToolAtom = ({ key, ...storageOptions }: ActiveToolOptions) =>
  atomWithStorage<string | undefined>(key, undefined, createToolIdStorage(storageOptions), {
    getOnInit: true,
  });
