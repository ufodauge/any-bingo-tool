import { useAtom } from "jotai";

import { allowSameElementOccurrenceAtom } from "../../core/state/coreAtoms";
import { ToggleSetting } from "../common/ToggleSetting";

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
