import { NO_INPUT, type Hotkey } from "@any-bingo/contract/view.ts";
import { hotkeyTargetOf } from "@any-bingo/engine/hotkeys.ts";

import { applyIntentAtom } from "#/app/run.ts";
import { engineScopeAtom } from "#/app/scope.ts";
import type { Store } from "#/features/store/startReloadOnChange.ts";

const HOTKEY_OF_KEY: Readonly<Record<string, Hotkey>> = { Enter: "enter" };

const OWN_ENTER_SELECTOR =
  "button, a[href], input, select, textarea, summary, dialog, [popover]:popover-open, [role='button'], [contenteditable]";

export type KeyEventLike = {
  readonly key: string;
  readonly defaultPrevented: boolean;
  readonly repeat: boolean;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly target: object | null;
};

const hasOwnEnterBehavior = (target: KeyEventLike["target"]): boolean =>
  (target as { closest?(selector: string): unknown } | null)?.closest?.(OWN_ENTER_SELECTOR) != null;

export const hotkeyOfEvent = (e: KeyEventLike): Hotkey | undefined => {
  const hotkey = HOTKEY_OF_KEY[e.key];
  const isPlainPress = !(
    e.defaultPrevented ||
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.shiftKey
  );
  return isPlainPress && !hasOwnEnterBehavior(e.target) ? hotkey : undefined;
};

export const startGuideHotkeys = (store: Store): (() => void) => {
  const onKeyDown = (e: KeyboardEvent) => {
    const hotkey = hotkeyOfEvent(e);
    if (hotkey === undefined) return;
    const target = hotkeyTargetOf(store.get(engineScopeAtom), hotkey);
    if (target === undefined) return;
    e.preventDefault();
    store.set(applyIntentAtom, target.pluginId, target.intent, NO_INPUT);
  };
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
};
