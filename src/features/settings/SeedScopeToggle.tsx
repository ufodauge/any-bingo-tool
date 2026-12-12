import { useAtomValue } from "jotai";

import { ToggleSetting } from "#/features/common/ToggleSetting.tsx";
import { useSetSeedScope } from "#/features/store/reroll.ts";
import { seedScopeAtom } from "#/features/store/seed.ts";

export const SeedScopeToggle = () => {
  const seedScope = useAtomValue(seedScopeAtom);
  const setSeedScope = useSetSeedScope();

  return (
    <ToggleSetting
      label="ボードごとにシードを持つ"
      checked={seedScope === "per-board"}
      onChange={(perBoard) => setSeedScope(perBoard ? "per-board" : "shared")}
    />
  );
};
