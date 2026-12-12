import { useAtomValue } from "jotai";

import { Toggle } from "#/core/ui/Toggle.tsx";
import { useSetSeedScope } from "#/features/store/reroll.ts";
import { seedScopeAtom } from "#/features/store/seed.ts";

export const SeedScopeToggle = () => {
  const seedScope = useAtomValue(seedScopeAtom);
  const setSeedScope = useSetSeedScope();

  return (
    <Toggle
      label="ボードごとにシードを持つ"
      checked={seedScope === "per-board"}
      onChange={(perBoard) => setSeedScope(perBoard ? "per-board" : "shared")}
    />
  );
};
