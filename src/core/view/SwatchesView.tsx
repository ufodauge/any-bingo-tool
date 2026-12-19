import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import type { SwatchShape } from "#/core/ui/Swatch.tsx";
import { SwatchPicker } from "#/core/ui/SwatchPicker.tsx";
import { cssColorOf } from "#/core/view/color.ts";
import { useIntentSink, useMenuClose } from "#/core/view/context.ts";
import { iconOf } from "#/core/view/icons.ts";

type Node = Extract<ViewNode<unknown>, { kind: "swatches" }>;

type Props = { node: Node };

const SHAPES: Readonly<Record<Node["shape"], SwatchShape>> = {
  fill: "dot",
  ring: "ring",
  bar: "bar",
};

export const SwatchesView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  const closeMenu = useMenuClose();
  const offset = node.none === undefined ? 0 : 1;
  return (
    <SwatchPicker
      value={node.selected}
      colors={node.colors.map(cssColorOf)}
      shape={SHAPES[node.shape]}
      tooltip={node.itemTooltips !== false}
      none={node.none && { label: node.none.label, Icon: iconOf(node.none.icon) }}
      labelOf={(value) => node.itemLabels[value - offset] ?? node.label}
      onChange={(value) => {
        send(node.intent, { kind: "number", value });
        if (node.closesMenu) closeMenu?.();
      }}
    />
  );
};
