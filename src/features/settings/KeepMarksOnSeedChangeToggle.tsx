import { useAtom } from "jotai";
import { Pin } from "lucide-react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { keepRoundOnReseedAtom } from "#/features/store/seed.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const KeepMarksOnSeedChangeToggle = () => {
  const [keepMarks, setKeepMarks] = useAtom(keepRoundOnReseedAtom);

  return (
    <IconToggle
      Icon={Pin}
      label={settingsMessages.keepMarksOnSeedChange}
      pressed={keepMarks}
      onPressedChange={setKeepMarks}
    />
  );
};
