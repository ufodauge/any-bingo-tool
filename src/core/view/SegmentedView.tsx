import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { SegmentedControl } from "#/core/ui/SegmentedControl.tsx";
import { useIntentSink } from "#/core/view/context.ts";
import { iconOf } from "#/core/view/icons.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "segmented" }> };

export const SegmentedView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  return (
    <SegmentedControl
      label={node.label}
      options={node.options.map(({ icon, label }, value) => ({
        value,
        label,
        Icon: iconOf(icon),
      }))}
      value={node.selected}
      onChange={(value) => send(node.intent, { kind: "number", value })}
    />
  );
};
