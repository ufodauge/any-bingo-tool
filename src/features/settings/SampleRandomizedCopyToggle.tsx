import { useAtom } from "jotai";

import { allowSameElementOccurrenceAtom } from "#/core/state/coreAtoms.ts";
import { Toggle } from "#/core/ui/Toggle.tsx";

export const SampleRandomizedCopyToggle = () => {
  const [allowSameOccurrence, setAllowSameOccurrence] = useAtom(allowSameElementOccurrenceAtom);

  return (
    <Toggle
      label="同じ要素の出現を許す"
      checked={allowSameOccurrence}
      onChange={setAllowSameOccurrence}
    />
  );
};
