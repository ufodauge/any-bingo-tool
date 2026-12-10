import { useAtomValue } from "jotai";

import { ToggleSetting } from "../common/ToggleSetting";
import { useSetSeedScope } from "../store/reroll";
import { seedScopeAtom } from "../store/seed";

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
