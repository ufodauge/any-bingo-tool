import { parseJsonOrUndefined } from "#/core/util/json.ts";

export type SyncStorage<Value> = {
  getItem: (key: string, initialValue: Value) => Value;
  setItem: (key: string, newValue: Value) => void;
  removeItem: (key: string) => void;
};

export type StringBackend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const browserLocalStorage = (): StringBackend | undefined =>
  typeof window === "undefined" ? undefined : window.localStorage;

export const createJsonStorage = <Value>(
  backend: StringBackend | undefined,
  decode: (json: unknown) => Value | undefined,
): SyncStorage<Value> => ({
  getItem: (key, initialValue) => {
    if (backend === undefined) return initialValue;
    try {
      const raw = backend.getItem(key);
      return raw === null ? initialValue : (decode(parseJsonOrUndefined(raw)) ?? initialValue);
    } catch {
      return initialValue;
    }
  },
  setItem: (key, value) =>
    value === undefined ? backend?.removeItem(key) : backend?.setItem(key, JSON.stringify(value)),
  removeItem: (key) => backend?.removeItem(key),
});
