// いまのレイアウトで使えるツールの並び (React から引く)
import { atom, useAtomValue } from "jotai";
import { useMemo } from "react";

import { usePlugins } from "../plugin/context";
import { gameStatusAtom } from "../state/gameStatus";
import { collectTools } from "./tools";

// ツールの出し分けに効くのは layoutTag だけ。塗りなど他の状態が変わるたびに再計算しないよう atom を分ける
const layoutTagAtom = atom((get) => get(gameStatusAtom).core.layoutTag);

export const useTools = () => {
  const plugins = usePlugins();
  const layoutTag = useAtomValue(layoutTagAtom);
  return useMemo(() => collectTools(plugins, layoutTag), [plugins, layoutTag]);
};
