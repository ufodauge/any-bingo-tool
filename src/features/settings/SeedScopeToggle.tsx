import { useAtomValue } from "jotai";
import { Layers } from "lucide-react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { useSetSeedScope } from "#/features/store/reroll.ts";
import { seedScopeAtom } from "#/features/store/seed.ts";
import { settingsMessages } from "#/messages/settings.ts";

export const SeedScopeToggle = () => {
  const seedScope = useAtomValue(seedScopeAtom);
  const setSeedScope = useSetSeedScope();

  return (
    <IconToggle
      Icon={Layers}
      label={settingsMessages.seedScope}
      pressed={seedScope === "per-board"}
      onPressedChange={(perBoard) => setSeedScope(perBoard ? "per-board" : "shared")}
    />
  );
};
