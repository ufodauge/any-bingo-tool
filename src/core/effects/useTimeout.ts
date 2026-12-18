import { useCallback, useEffect, useMemo, useRef } from "react";

export type Timeout = {
  start(durationMs: number, run: () => void): void;
  cancel(): void;
};

export const useTimeout = (): Timeout => {
  const idRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancel = useCallback((): void => {
    clearTimeout(idRef.current);
    idRef.current = undefined;
  }, []);
  const start = useCallback(
    (durationMs: number, run: () => void): void => {
      cancel();
      idRef.current = setTimeout(() => {
        idRef.current = undefined;
        run();
      }, durationMs);
    },
    [cancel],
  );
  useEffect(() => cancel, [cancel]);
  return useMemo(() => ({ start, cancel }), [start, cancel]);
};
