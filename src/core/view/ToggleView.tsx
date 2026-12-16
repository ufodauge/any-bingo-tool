import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { useIntentSink } from "#/core/view/context.ts";
import { iconOf } from "#/core/view/icons.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "toggle" }> };

export const ToggleView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  return (
    <IconToggle
      Icon={iconOf(node.icon)}
      label={node.label}
      pressed={node.pressed}
      onPressedChange={(value) => send(node.intent, { kind: "boolean", value })}
    />
  );
};
