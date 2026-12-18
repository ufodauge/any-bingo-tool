import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { TextArea } from "#/core/ui/TextArea.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { useIntentSink } from "#/core/view/context.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "text-field" }> };

export const TextFieldView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  const commit = (typed: string): void => {
    if (typed !== node.value) send(node.intent, { kind: "text", value: typed });
  };
  if (node.multiline === true) {
    return (
      <TextArea
        key={node.value}
        aria-label={node.label}
        title={node.label}
        defaultValue={node.value}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) commit(e.currentTarget.value);
        }}
      />
    );
  }
  return (
    <TextInput
      key={node.value}
      aria-label={node.label}
      title={node.label}
      defaultValue={node.value}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(e.currentTarget.value);
      }}
    />
  );
};
