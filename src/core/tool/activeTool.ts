import { atomWithStorage } from "jotai/utils";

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
  backend: StringBackend | undefined;
  readLegacy?: (read: (key: string) => string | null) => string | undefined;
};

const orFallbackOnError = <T>(fallback: T, read: () => T): T => {
  try {
    return read();
  } catch {
    return fallback;
  }
};

const parseToolId = (raw: string): string | undefined => {
  const value: unknown = JSON.parse(raw);
  return typeof value === "string" ? value : undefined;
};

export const createToolIdStorage = ({
  backend,
  readLegacy,
}: Omit<ActiveToolOptions, "key">): SyncStorage<string | undefined> => ({
  getItem: (key, initialValue) => {
    if (backend === undefined) return initialValue;
    return orFallbackOnError(initialValue, () => {
      const raw = backend.getItem(key);
      if (raw !== null) return parseToolId(raw) ?? initialValue;
      return readLegacy?.((legacyKey) => backend.getItem(legacyKey)) ?? initialValue;
    });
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

export const createActiveToolAtom = ({ key, ...storageOptions }: ActiveToolOptions) =>
  atomWithStorage<string | undefined>(key, undefined, createToolIdStorage(storageOptions), {
    getOnInit: true,
  });
