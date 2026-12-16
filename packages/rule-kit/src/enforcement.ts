import type { TileMark } from "@any-bingo/contract/appearance.ts";
import { enumOf } from "@any-bingo/contract/codec/codec.ts";
import { ALLOW, deny, type DenialStrength, type Verdict } from "@any-bingo/contract/op.ts";
import { numberInputOf, type InputValue, type ViewNode } from "@any-bingo/contract/view.ts";

import { ruleKitMessages } from "#/messages.ts";

export type Enforcement = DenialStrength;

const ENFORCEMENTS: readonly Enforcement[] = ["hint", "block"];

export const enforcementCodec = enumOf(ENFORCEMENTS);

export const DEFAULT_ENFORCEMENT: Enforcement = "hint";

const MARK_OF_DENIAL: Readonly<Record<Enforcement, TileMark>> = {
  hint: "discouraged",
  block: "unavailable",
};

export const verdictOf = (enforcement: Enforcement, allowed: boolean): Verdict =>
  allowed ? ALLOW : deny(enforcement);

export const denialMarkOf = (enforcement: Enforcement): TileMark => MARK_OF_DENIAL[enforcement];

export const enforcementSetting = <I>(current: Enforcement, intent: I): ViewNode<I> => ({
  kind: "segmented",
  label: ruleKitMessages.enforcement,
  options: [
    { icon: "eye", label: ruleKitMessages.enforcementHint },
    { icon: "ban", label: ruleKitMessages.enforcementBlock },
  ],
  selected: ENFORCEMENTS.indexOf(current),
  intent,
});

export const enforcementOfInput = (input: InputValue): Enforcement | undefined => {
  const index = numberInputOf(input);
  return index === undefined ? undefined : ENFORCEMENTS[index];
};
