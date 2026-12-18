import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { TextInput } from "#/core/ui/TextInput.tsx";
import { useIntentSink } from "#/core/view/context.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "text-field" }> };

export const TextFieldView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  return (
    <TextInput
      aria-label={node.label}
      title={node.label}
      value={node.value}
      onChange={(e) => send(node.intent, { kind: "text", value: e.currentTarget.value })}
    />
  );
};
