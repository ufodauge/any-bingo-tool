import type { ViewTransitionInstance } from "react";

type SlideSide = "inline-start" | "inline-end";

const SIGN_OF: Record<SlideSide, "-1" | "1"> = { "inline-start": "-1", "inline-end": "1" };

const tokenOf = (name: string) =>
  document.documentElement.computedStyleMap().get(name)?.toString().trim() ?? "";

const timing = () => ({
  duration: Number.parseFloat(tokenOf("--duration-slow")),
  easing: tokenOf("--ease-out"),
  fill: "both" as const,
});

const offsetOf = (side: SlideSide) => `calc(${SIGN_OF[side]} * var(--space-6)) 0`;

/**
 * @example
 * slideFrom("inline-end").onEnter(instance, [])
 * // => cancel function of the entering animation
 */
export const slideFrom = (side: SlideSide) => ({
  onEnter: (instance: ViewTransitionInstance) => {
    const animation = instance.new.animate(
      { opacity: [0, 1], translate: [offsetOf(side), "0 0"] },
      timing(),
    );
    return () => animation.cancel();
  },
  onExit: (instance: ViewTransitionInstance) => {
    const animation = instance.old.animate(
      { opacity: [1, 0], translate: ["0 0", offsetOf(side)] },
      timing(),
    );
    return () => animation.cancel();
  },
});
