import { useRef } from "react";

import { useTimeout } from "#/core/effects/useTimeout.ts";

type PressPoint = { readonly clientX: number; readonly clientY: number };

type Options = {
  durationMs: number;
  slopPx: number;
  onLongPress: () => void;
};

type PressOutcome = "tap" | "long-press" | "moved";

export type LongPress = {
  begin(point: PressPoint): void;
  move(point: PressPoint): void;
  finish(): PressOutcome;
  cancel(): void;
  consumeLongPress(): boolean;
};

type Phase = "idle" | "pressing" | "moved" | "long-press";

export const useLongPress = ({ durationMs, slopPx, onLongPress }: Options): LongPress => {
  const timeout = useTimeout();
  const originRef = useRef<PressPoint | undefined>(undefined);
  const phaseRef = useRef<Phase>("idle");

  return {
    begin: (point) => {
      originRef.current = point;
      phaseRef.current = "pressing";
      timeout.start(durationMs, () => {
        phaseRef.current = "long-press";
        onLongPress();
      });
    },
    move: ({ clientX, clientY }) => {
      const origin = originRef.current;
      if (phaseRef.current !== "pressing" || origin === undefined) return;
      if (Math.hypot(clientX - origin.clientX, clientY - origin.clientY) > slopPx) {
        timeout.cancel();
        phaseRef.current = "moved";
      }
    },
    finish: () => {
      timeout.cancel();
      const phase = phaseRef.current;
      if (phase !== "long-press") phaseRef.current = "idle";
      switch (phase) {
        case "pressing":
          return "tap";
        case "long-press":
          return "long-press";
        default:
          return "moved";
      }
    },
    cancel: () => {
      timeout.cancel();
      phaseRef.current = "idle";
    },
    consumeLongPress: () => {
      const wasLongPress = phaseRef.current === "long-press";
      if (wasLongPress) phaseRef.current = "idle";
      return wasLongPress;
    },
  };
};
