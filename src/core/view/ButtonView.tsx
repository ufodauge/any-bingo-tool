import type { ViewNode } from "@any-bingo/contract/view.ts";
import { NO_INPUT } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { cssColorOf } from "#/core/view/color.ts";
import { useIntentSink, useMenuClose } from "#/core/view/context.ts";
import { iconOf } from "#/core/view/icons.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "button" }> };

export const ButtonView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  const closeMenu = useMenuClose();
  return (
    <IconButton
      Icon={iconOf(node.icon)}
      label={node.label}
      variant={node.prominence === "default" ? "default" : "quiet"}
      pressed={node.pressed}
      disabled={node.disabled}
      style={node.tint === undefined ? undefined : { color: cssColorOf(node.tint) }}
      onClick={() => {
        send(node.intent, NO_INPUT);
        if (node.closesMenu) closeMenu?.();
      }}
    />
  );
};
