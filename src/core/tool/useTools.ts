import { atom, useAtomValue } from "jotai";
import { useMemo } from "react";

import { usePlugins } from "../plugin/context";
import { gameStatusAtom } from "../state/gameStatus";
import { collectTools } from "./tools";

const layoutTagAtom = atom((get) => get(gameStatusAtom).core.layoutTag);

export const useTools = () => {
  const plugins = usePlugins();
  const layoutTag = useAtomValue(layoutTagAtom);
  return useMemo(() => collectTools(plugins, layoutTag), [plugins, layoutTag]);
};
