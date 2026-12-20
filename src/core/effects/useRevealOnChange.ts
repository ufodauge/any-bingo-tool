import { useCallback, type RefCallback } from "react";

export const useRevealOnChange = (selected: unknown): RefCallback<Element> =>
  useCallback(
    (element: Element | null) => {
      if (element !== null && selected !== undefined) {
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    },
    [selected],
  );
