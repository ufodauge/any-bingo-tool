import { useAtom } from "jotai";
import { Copy } from "lucide-react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { allowSameElementOccurrenceAtom } from "#/features/store/seed.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const SampleRandomizedCopyToggle = () => {
  const [allowSameOccurrence, setAllowSameOccurrence] = useAtom(allowSameElementOccurrenceAtom);

  return (
    <IconToggle
      Icon={Copy}
      label={settingsMessages.sampleRandomizedCopy}
      pressed={allowSameOccurrence}
      onPressedChange={setAllowSameOccurrence}
    />
  );
};
