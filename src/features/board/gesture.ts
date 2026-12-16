import type { Target } from "@any-bingo/contract/target.ts";
import type { ToolEntry } from "@any-bingo/engine/tools.ts";
import { useSetAtom } from "jotai";
import { createContext, useContext, type RefObject } from "react";

import { clickToolAtom, enterToolAtom, pressToolAtom, releaseToolAtom } from "#/app/run.ts";
import { beginPointerTransaction } from "#/core/state/queryParams.ts";

export type Gesture = { readonly toolId: string; readonly memo: unknown };

export type GestureSession = RefObject<Gesture | undefined>;

export const GestureContext = createContext<GestureSession | undefined>(undefined);

const GESTURE_END_EVENTS = ["pointerup", "pointercancel"] as const;

const clearOnPointerEnd = (session: GestureSession): void => {
  const end = () => {
    session.current = undefined;
    for (const type of GESTURE_END_EVENTS) window.removeEventListener(type, end);
  };
  for (const type of GESTURE_END_EVENTS) window.addEventListener(type, end);
};

export type ToolGesture = {
  click(entry: ToolEntry, target: Target): void;
  press(entry: ToolEntry, target: Target): void;
  enter(entry: ToolEntry, target: Target): void;
  release(entry: ToolEntry, target: Target): void;
};

export const useToolGesture = (): ToolGesture => {
  const sessionRef = useContext(GestureContext);
  const click = useSetAtom(clickToolAtom);
  const press = useSetAtom(pressToolAtom);
  const enter = useSetAtom(enterToolAtom);
  const release = useSetAtom(releaseToolAtom);
  return {
    click,
    press: (entry, target) => {
      beginPointerTransaction();
      const memo = press(entry, target);
      if (sessionRef !== undefined) {
        sessionRef.current = { toolId: entry.id, memo };
        clearOnPointerEnd(sessionRef);
      }
    },
    enter: (entry, target) => {
      const gesture = sessionRef?.current;
      if (sessionRef === undefined || gesture === undefined || gesture.toolId !== entry.id) return;
      sessionRef.current = { toolId: entry.id, memo: enter(entry, target, gesture.memo) };
    },
    release: (entry, target) => {
      const gesture = sessionRef?.current;
      if (gesture === undefined || gesture.toolId !== entry.id) return;
      release(entry, target, gesture.memo);
    },
  };
};

export const releasePointerCaptureIfHeld = (element: Element, pointerId: number): void => {
  if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
};

export const isPrimaryButton = (e: { button: number }): boolean => e.button === 0;

export const isDragging = (e: { buttons: number }): boolean => e.buttons === 1;
