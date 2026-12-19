import type { ViewNode } from "@any-bingo/contract/view.ts";
import type { ReactNode } from "react";

import { IconField } from "#/core/ui/IconField.tsx";
import { Select } from "#/core/ui/Select.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { useIntentSink } from "#/core/view/context.ts";
import { iconOf } from "#/core/view/icons.ts";

type Props = { node: Extract<ViewNode<unknown>, { kind: "number" }> };

const SELECT_OPTIONS_MAX = 16;

export const NumberView = ({ node }: Props): ReactNode => {
  const send = useIntentSink();
  const sendNumber = (value: number) => {
    if (!Number.isNaN(value) && value !== node.value) send(node.intent, { kind: "number", value });
  };
  const optionCount = node.max - node.min + 1;
  return (
    <IconField Icon={iconOf(node.icon)} label={node.label}>
      {optionCount <= SELECT_OPTIONS_MAX ? (
        <Select
          aria-label={node.label}
          value={node.value}
          onChange={(e) => sendNumber(Number(e.currentTarget.value))}
        >
          {Array.from({ length: optionCount }, (_, i) => node.min + i).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
      ) : (
        <TextInput
          type="number"
          inputMode="numeric"
          aria-label={node.label}
          min={node.min}
          max={node.max}
          key={node.value}
          defaultValue={node.value}
          onBlur={(e) => sendNumber(e.currentTarget.valueAsNumber)}
          onKeyDown={(e) => {
            if (e.key === "Enter") sendNumber(e.currentTarget.valueAsNumber);
          }}
        />
      )}
    </IconField>
  );
};
