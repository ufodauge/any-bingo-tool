import type { createStore } from "jotai";

import { redoAtom, undoAtom } from "./store/queryParams";

const NON_TEXT_INPUT_TYPES = new Set(["checkbox", "radio", "range", "button", "submit", "color"]);

// 文字入力中は、ブラウザ標準の文字の undo に任せる
export const isTextEditing = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && !NON_TEXT_INPUT_TYPES.has(target.type)));

// undo/redo のショートカットは画面のどこにいても効く常時 1 本のリスナーなので、
// コンポーネントに紐づけず React の外で window に登録する。戻り値は解除関数。
export const startUndoRedoShortcuts = (store: ReturnType<typeof createStore>): (() => void) => {
  const onKeyDown = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || isTextEditing(e.target)) {
      return;
    }
    const key = e.key.toLowerCase();
    if (key === "z" && !e.shiftKey) {
      e.preventDefault();
      store.set(undoAtom);
    } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
      e.preventDefault();
      store.set(redoAtom);
    }
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
};
