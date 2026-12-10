import { atom, type Getter, type Setter } from "jotai";

import { getCurrentQueryParams } from "../../libs/getCurrentQueryParams";

const PARAM_NAME = "s";
const LEGACY_PARAM_NAME = "game-status";

/**
 * 状態 S の具体的な形 (codec・schema・既定値) は core が知らなくてよいので、呼び出し側から受け取る。
 * core が features の型や値に依存すると、依存の向きが逆転してしまうため
 */
export type StatusCodec<S> = {
  defaultStatus: S;
  /** `?s=` の値 (base64url) から状態へ。不正なら throw */
  decode: (raw: string) => S;
  /** 旧形式 `?game-status=` の値から状態へ。不正なら throw */
  decodeLegacy: (raw: string) => S;
  /** 状態から `?s=` の値へ。表現できなければ throw */
  encode: (status: S) => string;
  /** 前後の状態の差を表すキーの列 ("a+b")。連続入力のまとめ判定に使う */
  changeKind: (prev: S, next: S) => string;
  /** 連続入力を 1 件の undo にまとめてよい項目のキー */
  coalescingKeys: ReadonlySet<string>;
};

// --- undo / redo ---
//
// 履歴はエンコード済みの状態文字列 (?s= の値) をメモリにだけ持つ。
//
// まとめ方 (1 回の undo で戻る単位):
// - トランザクション: beginTransaction から endTransaction までの書き込みは 1 件。
//   ペイントのドラッグ (pointerdown から pointerup) や、シード変更に伴うマスのリセットなど
//   複数の書き込みで 1 操作になるものに使う
// - 連続入力: シード・色の文字列のように 1 文字ごとに書き込まれる項目は、
//   同じ項目だけを変える書き込みが COALESCE_MS 以内に続く間は 1 件にまとめる
//   (マスの塗りは項目が marks、得点は customPoints なので、まとめず素早い連打も 1 クリック 1 件)
// - 変化のない書き込み (エンコード結果が同じ) は積まない
const HISTORY_MAX = 200;
const COALESCE_MS = 500;

type History = { past: string[]; future: string[] };
const historyAtom = atom<History>({ past: [], future: [] });

export const canUndoAtom = atom((get) => get(historyAtom).past.length > 0);
export const canRedoAtom = atom((get) => get(historyAtom).future.length > 0);

let transactionDepth = 0;
let transactionRecorded = false;
let lastWrite: { time: number; kind: string } | undefined;

export const beginTransaction = (): void => {
  transactionDepth += 1;
};

export const endTransaction = (): void => {
  transactionDepth = Math.max(0, transactionDepth - 1);
  if (transactionDepth === 0) {
    transactionRecorded = false;
    lastWrite = undefined;
  }
};

export const runInTransaction = <T>(fn: () => T): T => {
  beginTransaction();
  try {
    return fn();
  } finally {
    endTransaction();
  }
};

let pointerTransactionActive = false;

/** 次の pointerup / pointercancel (取りこぼし対策で blur も) まで 1 つのトランザクションにする (ペイントのドラッグ用) */
export const beginPointerTransaction = (): void => {
  if (pointerTransactionActive) return;
  pointerTransactionActive = true;
  beginTransaction();
  const end = () => {
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    window.removeEventListener("blur", end);
    pointerTransactionActive = false;
    endTransaction();
  };
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  window.addEventListener("blur", end);
};

/**
 * 状態を `?s=` に書く atom と undo / redo の atom を作る。
 * 履歴とトランザクションはモジュールで 1 つだけ持つ (URL が 1 つしかないため)
 */
export const createQueryParamsAtoms = <S>(codec: StatusCodec<S>) => {
  const { defaultStatus } = codec;

  const toStatusString = (status: S): string | undefined => {
    try {
      // base64url なら `+` が無いので URLSearchParams にスペースへ壊されない
      return codec.encode(status);
    } catch (error) {
      console.error(error);
      return undefined;
    }
  };

  const fromStatusString = (raw: string): S => {
    try {
      return codec.decode(raw);
    } catch (error) {
      console.error(error);
      return defaultStatus;
    }
  };

  const fromLegacyStatusString = (raw: string): S => {
    try {
      return codec.decodeLegacy(raw);
    } catch (error) {
      console.error(error);
      return defaultStatus;
    }
  };

  const queryParamsPrimitiveAtom = atom<S>();

  const readStatus = (primitive: S | undefined): S => {
    const queryParams = getCurrentQueryParams();
    const raw = queryParams.get(PARAM_NAME);
    if (raw !== null) {
      return fromStatusString(raw);
    }

    const legacyRaw = queryParams.get(LEGACY_PARAM_NAME);
    if (legacyRaw !== null) {
      return fromLegacyStatusString(legacyRaw);
    }

    return primitive ?? defaultStatus;
  };

  // 履歴に積まずに URL とメモリ上の状態を更新する
  const writeStatus = (set: Setter, value: S): void => {
    const queryParams = getCurrentQueryParams();
    const status = toStatusString(value);
    if (status) {
      queryParams.set(PARAM_NAME, status);
      queryParams.delete(LEGACY_PARAM_NAME);
    }
    const paramsStr = queryParams.toString();

    history.replaceState(
      history.state,
      "",
      paramsStr ? `${document.location.pathname}?${paramsStr}` : document.location.pathname,
    );
    set(queryParamsPrimitiveAtom, value);
  };

  const queryParamsAtom = atom(
    (get) => readStatus(get(queryParamsPrimitiveAtom)),
    (get, set, value: S) => {
      const prev = readStatus(get(queryParamsPrimitiveAtom));
      const prevEncoded = toStatusString(prev);
      const nextEncoded = toStatusString(value);

      if (prevEncoded !== undefined && nextEncoded !== undefined && prevEncoded !== nextEncoded) {
        const now = Date.now();
        const kind = codec.changeKind(prev, value);
        const inTransaction = transactionDepth > 0;
        const coalesce = inTransaction
          ? transactionRecorded
          : lastWrite !== undefined &&
            lastWrite.kind === kind &&
            now - lastWrite.time < COALESCE_MS &&
            kind.split("+").every((key) => codec.coalescingKeys.has(key));

        if (!coalesce) {
          set(historyAtom, ({ past }) => ({
            past: [...past, prevEncoded].slice(-HISTORY_MAX),
            future: [],
          }));
        } else {
          set(historyAtom, ({ past }) => ({ past, future: [] }));
        }
        if (inTransaction) {
          transactionRecorded = true;
        } else {
          lastWrite = { time: now, kind };
        }
      }
      writeStatus(set, value);
    },
  );

  const moveHistory = (get: Getter, set: Setter, from: "past" | "future"): void => {
    const history = get(historyAtom);
    const source = history[from];
    const target = source.at(-1);
    if (target === undefined) return;

    const currentEncoded = toStatusString(readStatus(get(queryParamsPrimitiveAtom)));
    const to = from === "past" ? "future" : "past";
    set(historyAtom, {
      ...history,
      [from]: source.slice(0, -1),
      [to]: currentEncoded === undefined ? history[to] : [...history[to], currentEncoded],
    });
    lastWrite = undefined;
    writeStatus(set, fromStatusString(target));
  };

  return {
    queryParamsAtom,
    undoAtom: atom(null, (get, set) => moveHistory(get, set, "past")),
    redoAtom: atom(null, (get, set) => moveHistory(get, set, "future")),
  };
};
