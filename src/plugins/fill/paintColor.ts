// ペイントツールで塗る色 (パレット番号 + 1、0 = 未塗りに戻す)。ブラウザごとの設定で、URL には載せない
import { atomWithStorage } from "jotai/utils";

type SyncStorage<Value> = {
  getItem: (key: string, initialValue: Value) => Value;
  setItem: (key: string, newValue: Value) => void;
  removeItem: (key: string) => void;
};

const KEY = "fill:paint-color";
/** 旧 `{ mode: "paint", currentColorIndex }` を保存していたキー */
export const LEGACY_OPERATION_MODE_KEY = "board:board-operation-mode";

/**
 * 旧キーの値 (JSON) からペイントの色を読み替える。ペイント中でない・壊れた値は undefined。
 * 旧データは default / paint の 2 択で、ペイントの色は paint のときだけ持っていた
 */
export const readLegacyPaintColor = (raw: string | null): number | undefined => {
  if (raw === null) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === "object" &&
      value !== null &&
      "mode" in value &&
      value.mode === "paint" &&
      "currentColorIndex" in value &&
      typeof value.currentColorIndex === "number" &&
      Number.isInteger(value.currentColorIndex) &&
      value.currentColorIndex >= 0
    ) {
      return value.currentColorIndex;
    }
  } catch {
    // 壊れた値は無かったものとして扱う
  }
  return undefined;
};

type Backend = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** 新しいキーが無いときだけ旧キーの色を使う。旧キーは書き換えない */
export const createPaintColorStorage = (backend: Backend | undefined): SyncStorage<number> => ({
  getItem: (key, initialValue) => {
    if (backend === undefined) return initialValue;
    try {
      const raw = backend.getItem(key);
      if (raw !== null) {
        const value: unknown = JSON.parse(raw);
        return typeof value === "number" && Number.isInteger(value) && value >= 0
          ? value
          : initialValue;
      }
      return readLegacyPaintColor(backend.getItem(LEGACY_OPERATION_MODE_KEY)) ?? initialValue;
    } catch {
      return initialValue;
    }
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
