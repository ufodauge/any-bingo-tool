import { atom, useAtomValue } from "jotai";
import { useMemo } from "react";

import { usePlugins } from "#/core/plugin/context.tsx";
import { gameStatusAtom } from "#/core/state/gameStatus.ts";
import { collectTools } from "#/core/tool/tools.ts";

const layoutTagAtom = atom((get) => get(gameStatusAtom).core.layoutTag);

export const useTools = () => {
  const plugins = usePlugins();
  const layoutTag = useAtomValue(layoutTagAtom);
  return useMemo(() => collectTools(plugins, layoutTag), [plugins, layoutTag]);
};
