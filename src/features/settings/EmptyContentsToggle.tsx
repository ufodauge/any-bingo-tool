import { useAtom } from "jotai";
import { SquareDashed } from "lucide-react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { emptyContentsAtom } from "#/features/store/contents.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const EmptyContentsToggle = () => {
  const [isEmpty, setEmpty] = useAtom(emptyContentsAtom);

  return (
    <IconToggle
      Icon={SquareDashed}
      label={settingsMessages.emptyContents}
      pressed={isEmpty}
      onPressedChange={setEmpty}
    />
  );
};
