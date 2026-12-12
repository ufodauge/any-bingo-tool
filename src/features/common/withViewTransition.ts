import { flushSync } from "react-dom";

import "#/features/common/viewTransition.css";

const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const withViewTransition = (update: () => void) => {
  if (!document.startViewTransition || prefersReducedMotion()) {
    update();
    return;
  }
  document.startViewTransition(() => flushSync(update));
};
