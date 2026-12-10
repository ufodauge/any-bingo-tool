import type { Atom, createStore } from "jotai";

export type Store = ReturnType<typeof createStore>;

export const startReloadOnChange = <T>(
  store: Store,
  source: Atom<T>,
  load: (value: T, signal: AbortSignal) => void,
): (() => void) => {
  let controller: AbortController | undefined;
  const reload = () => {
    controller?.abort();
    controller = new AbortController();
    load(store.get(source), controller.signal);
  };
  reload();
  const unsubscribe = store.sub(source, reload);
  return () => {
    unsubscribe();
    controller?.abort();
  };
};
