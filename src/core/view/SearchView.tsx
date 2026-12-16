import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { IconField } from "#/core/ui/IconField.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { useIntentSink } from "#/core/view/context.ts";
import { iconOf } from "#/core/view/icons.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "search" }> };

export const SearchView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  return (
    <IconField Icon={iconOf(node.icon)} label={node.label}>
      <TextInput
        type="search"
        aria-label={node.label}
        value={node.value}
        onChange={(e) => send(node.intent, { kind: "text", value: e.currentTarget.value })}
      />
    </IconField>
  );
};
