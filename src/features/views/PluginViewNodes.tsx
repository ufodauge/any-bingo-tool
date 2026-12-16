import type { PluginId } from "@any-bingo/contract/plugin.ts";
import type { ViewNode } from "@any-bingo/contract/view.ts";
import { useSetAtom } from "jotai";
import type { ReactNode } from "react";

import { applyIntentAtom } from "#/app/run.ts";
import { PluginViews } from "#/core/view/PluginViews.tsx";

type Props = {
  pluginId: PluginId;
  nodes: readonly ViewNode<unknown>[];
};

export const PluginViewNodes = ({ pluginId, nodes }: Props): ReactNode => {
  const apply = useSetAtom(applyIntentAtom);
  return <PluginViews nodes={nodes} onIntent={(intent, input) => apply(pluginId, intent, input)} />;
};
