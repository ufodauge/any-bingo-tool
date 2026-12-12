import { useAtom } from "jotai";

import { allowSameElementOccurrenceAtom } from "#/core/state/coreAtoms.ts";
import { ToggleSetting } from "#/features/common/ToggleSetting.tsx";

export const SampleRandomizedCopyToggle = () => {
  const [allowSameOccurrence, setAllowSameOccurrence] = useAtom(allowSameElementOccurrenceAtom);

  return (
    <ToggleSetting
      label="同じ要素の出現を許す"
      checked={allowSameOccurrence}
      onChange={setAllowSameOccurrence}
    />
  );
};
