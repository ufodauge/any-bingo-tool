import { useAtom } from "jotai";

import { allowSameElementOccurrenceAtom } from "#/core/state/coreAtoms.ts";
import { Toggle } from "#/core/ui/Toggle.tsx";
import { settingsMessages } from "#/messages/settings.ts";

export const SampleRandomizedCopyToggle = () => {
  const [allowSameOccurrence, setAllowSameOccurrence] = useAtom(allowSameElementOccurrenceAtom);

  return (
    <Toggle
      label={settingsMessages.sampleRandomizedCopy}
      checked={allowSameOccurrence}
      onChange={setAllowSameOccurrence}
    />
  );
};
