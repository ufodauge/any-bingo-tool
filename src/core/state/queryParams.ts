import { atom, type Getter, type Setter } from "jotai";

import { getCurrentQueryParams } from "../../libs/getCurrentQueryParams";
import { CHANGE_KIND_SEPARATOR } from "./codec";

const PARAM_NAME = "s";
const LEGACY_PARAM_NAME = "game-status";

export type StatusCodec<S> = {
  defaultStatus: S;
  decode: (raw: string) => S;
  decodeLegacy: (raw: string) => S;
  encode: (status: S) => string;
  changeKind: (prev: S, next: S) => string;
  coalescingKeys: ReadonlySet<string>;
};

const HISTORY_MAX = 200;
const COALESCE_MS = 500;

type History = { past: string[]; future: string[] };
type HistorySide = keyof History;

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

const POINTER_TRANSACTION_END_EVENTS = ["pointerup", "pointercancel", "blur"] as const;

export const beginPointerTransaction = (): void => {
  if (pointerTransactionActive) return;
  pointerTransactionActive = true;
  beginTransaction();
  const end = () => {
    for (const type of POINTER_TRANSACTION_END_EVENTS) window.removeEventListener(type, end);
    pointerTransactionActive = false;
    endTransaction();
  };
  for (const type of POINTER_TRANSACTION_END_EVENTS) window.addEventListener(type, end);
};

const isCoalescingKind = (kind: string, coalescingKeys: ReadonlySet<string>): boolean =>
  kind.split(CHANGE_KIND_SEPARATOR).every((key) => coalescingKeys.has(key));

const isCoalescedWithLastWrite = (kind: string, now: number, coalescingKeys: ReadonlySet<string>) =>
  lastWrite !== undefined &&
  lastWrite.kind === kind &&
  now - lastWrite.time < COALESCE_MS &&
  isCoalescingKind(kind, coalescingKeys);

const recordedPast = (past: readonly string[], entry: string): string[] =>
  [...past, entry].slice(-HISTORY_MAX);

const logAndFallback = <T>(fallback: T, compute: () => T): T => {
  try {
    return compute();
  } catch (error) {
    console.error(error);
    return fallback;
  }
};

export const createQueryParamsAtoms = <S>(codec: StatusCodec<S>) => {
  const { defaultStatus } = codec;

  const toStatusString = (status: S): string | undefined =>
    logAndFallback(undefined, () => codec.encode(status));

  const fromStatusString = (raw: string): S =>
    logAndFallback(defaultStatus, () => codec.decode(raw));

  const fromLegacyStatusString = (raw: string): S =>
    logAndFallback(defaultStatus, () => codec.decodeLegacy(raw));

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

  const recordHistory = (set: Setter, prevEncoded: string, kind: string): void => {
    const now = Date.now();
    const coalesce =
      transactionDepth > 0
        ? transactionRecorded
        : isCoalescedWithLastWrite(kind, now, codec.coalescingKeys);

    set(historyAtom, ({ past }) => ({
      past: coalesce ? past : recordedPast(past, prevEncoded),
      future: [],
    }));
    if (transactionDepth > 0) {
      transactionRecorded = true;
    } else {
      lastWrite = { time: now, kind };
    }
  };

  const queryParamsAtom = atom(
    (get) => readStatus(get(queryParamsPrimitiveAtom)),
    (get, set, value: S) => {
      const prev = readStatus(get(queryParamsPrimitiveAtom));
      const prevEncoded = toStatusString(prev);
      const nextEncoded = toStatusString(value);

      if (prevEncoded !== undefined && nextEncoded !== undefined && prevEncoded !== nextEncoded) {
        recordHistory(set, prevEncoded, codec.changeKind(prev, value));
      }
      writeStatus(set, value);
    },
  );

  const moveHistory = (get: Getter, set: Setter, from: HistorySide): void => {
    const history = get(historyAtom);
    const source = history[from];
    const target = source.at(-1);
    if (target === undefined) return;

    const currentEncoded = toStatusString(readStatus(get(queryParamsPrimitiveAtom)));
    const to: HistorySide = from === "past" ? "future" : "past";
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
