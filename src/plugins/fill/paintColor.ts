import { atomWithStorage } from "jotai/utils";

type SyncStorage<Value> = {
  getItem: (key: string, initialValue: Value) => Value;
  setItem: (key: string, newValue: Value) => void;
  removeItem: (key: string) => void;
};

type Backend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "fill:paint-color";
export const LEGACY_OPERATION_MODE_KEY = "board:board-operation-mode";

const attempt = <T>(run: () => T, fallback: T): T => {
  try {
    return run();
  } catch {
    return fallback;
  }
};

const parseJsonOrUndefined = (raw: string): unknown =>
  attempt<unknown>(() => JSON.parse(raw), undefined);

const isColorIndex = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * @example readLegacyPaintColor('{"mode":"paint","currentColorIndex":2}') // => 2
 * @example readLegacyPaintColor('{"mode":"default"}') // => undefined
 */
export const readLegacyPaintColor = (raw: string | null): number | undefined => {
  if (raw === null) return undefined;
  const value = parseJsonOrUndefined(raw);
  return typeof value === "object" &&
    value !== null &&
    "mode" in value &&
    value.mode === "paint" &&
    "currentColorIndex" in value &&
    isColorIndex(value.currentColorIndex)
    ? value.currentColorIndex
    : undefined;
};

export const createPaintColorStorage = (backend: Backend | undefined): SyncStorage<number> => ({
  getItem: (key, initialValue) => {
    if (backend === undefined) return initialValue;
    return attempt(() => {
      const raw = backend.getItem(key);
      if (raw === null) {
        return readLegacyPaintColor(backend.getItem(LEGACY_OPERATION_MODE_KEY)) ?? initialValue;
      }
      const value = parseJsonOrUndefined(raw);
      return isColorIndex(value) ? value : initialValue;
    }, initialValue);
  },
  setItem: (key, value) => backend?.setItem(key, JSON.stringify(value)),
  removeItem: (key) => backend?.removeItem(key),
});

export const fillPaintColorAtom = atomWithStorage<number>(
  KEY,
  0,
  createPaintColorStorage(typeof window === "undefined" ? undefined : window.localStorage),
  { getOnInit: true },
);
