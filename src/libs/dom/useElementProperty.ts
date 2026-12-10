import { useCallback } from "react";
import type { RefCallback } from "react";

export const useElementProperty = <E extends Element, K extends keyof E>(
  name: K,
  value: E[K],
): RefCallback<E> =>
  useCallback(
    (element: E | null) => {
      if (element) element[name] = value;
    },
    [name, value],
  );
