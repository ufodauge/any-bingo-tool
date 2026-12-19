import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { ButtonView } from "#/core/view/ButtonView.tsx";
import { CounterView } from "#/core/view/CounterView.tsx";
import { DisclosureView } from "#/core/view/DisclosureView.tsx";
import { GroupView } from "#/core/view/GroupView.tsx";
import { LogView } from "#/core/view/LogView.tsx";
import { NumberView } from "#/core/view/NumberView.tsx";
import { ResourceChoicesView } from "#/core/view/ResourceChoicesView.tsx";
import { ResourceImageView } from "#/core/view/ResourceImageView.tsx";
import { SegmentedView } from "#/core/view/SegmentedView.tsx";
import { SidesView } from "#/core/view/SidesView.tsx";
import { StepsView } from "#/core/view/StepsView.tsx";
import { SwatchesView } from "#/core/view/SwatchesView.tsx";
import { SwatchView } from "#/core/view/SwatchView.tsx";
import { TextFieldView } from "#/core/view/TextFieldView.tsx";
import { ToggleGridView } from "#/core/view/ToggleGridView.tsx";
import { ToggleView } from "#/core/view/ToggleView.tsx";

type Props = { node: ViewNode<unknown> };

export const ViewNodeView = ({ node }: Props): ReactNode => {
  switch (node.kind) {
    case "counter":
      return <CounterView node={node} />;
    case "button":
      return <ButtonView node={node} />;
    case "log":
      return <LogView node={node} />;
    case "toggle":
      return <ToggleView node={node} />;
    case "segmented":
      return <SegmentedView node={node} />;
    case "swatches":
      return <SwatchesView node={node} />;
    case "number":
      return <NumberView node={node} />;
    case "text-field":
      return <TextFieldView node={node} />;
    case "resource-choices":
      return <ResourceChoicesView node={node} />;
    case "resource-image":
      return <ResourceImageView node={node} />;
    case "swatch":
      return <SwatchView node={node} />;
    case "toggle-grid":
      return <ToggleGridView node={node} />;
    case "group":
      return <GroupView node={node} />;
    case "disclosure":
      return <DisclosureView node={node} />;
    case "sides":
      return <SidesView node={node} />;
    case "steps":
      return <StepsView node={node} />;
  }
};

type ListProps = { nodes: readonly ViewNode<unknown>[] };

export const ViewNodeList = ({ nodes }: ListProps): ReactNode =>
  nodes.map((node, i) => <ViewNodeView key={i} node={node} />);
