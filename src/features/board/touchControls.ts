import type { TileAt } from "@any-bingo/contract/state.ts";
import { atom } from "jotai";

export const LONG_PRESS_MS = 500;
export const LONG_PRESS_SLOP_PX = 10;
export const TOUCH_CONTROLS_SHOWN_MS = 4000;

const sameTile = (a: TileAt | undefined, b: TileAt): boolean =>
  a !== undefined && a.boardIndex === b.boardIndex && a.key === b.key;

export const touchControlsTileAtom = atom<TileAt | undefined>(undefined);

export const showTouchControlsAtom = atom(null, (_get, set, at: TileAt): void => {
  set(touchControlsTileAtom, at);
});

export const hideTouchControlsAtom = atom(null, (get, set, at?: TileAt): void => {
  if (at === undefined || sameTile(get(touchControlsTileAtom), at)) {
    set(touchControlsTileAtom, undefined);
  }
});

export const isTouchControlsTile = (shown: TileAt | undefined, at: TileAt): boolean =>
  sameTile(shown, at);
