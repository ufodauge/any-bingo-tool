import { useCallback } from "react";
import type { RefCallback } from "react";

/**
 * 要素のプロパティ (属性ではなく DOM プロパティ) を、値に合わせて命令的に設定する ref コールバックを返す。
 * checkbox の indeterminate のように、JSX の props では指定できないものに使う。
 * value が変わると ref コールバックの同一性が変わり、React が付け直す (= 再設定される) ので useEffect は不要。
 */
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
