import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { IntentContext, type IntentSink } from "#/core/view/context.ts";
import { ViewNodeList } from "#/core/view/ViewNodeView.tsx";

type Props = {
  nodes: readonly ViewNode<unknown>[];
  onIntent: IntentSink;
};

export const PluginViews = ({ nodes, onIntent }: Props): ReactNode => (
  <IntentContext value={onIntent}>
    <ViewNodeList nodes={nodes} />
  </IntentContext>
);
