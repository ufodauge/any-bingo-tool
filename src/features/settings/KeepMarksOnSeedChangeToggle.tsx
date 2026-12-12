import { useAtom } from "jotai";

import { Toggle } from "#/core/ui/Toggle.tsx";
import { keepRoundOnReseedAtom } from "#/features/store/seed.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const KeepMarksOnSeedChangeToggle = () => {
  const [keepMarks, setKeepMarks] = useAtom(keepRoundOnReseedAtom);

  return (
    <Toggle
      label={settingsMessages.keepMarksOnSeedChange}
      checked={keepMarks}
      onChange={setKeepMarks}
    />
  );
};
