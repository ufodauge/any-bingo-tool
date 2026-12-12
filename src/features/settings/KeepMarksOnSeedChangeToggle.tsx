import { useAtom } from "jotai";

import { ToggleSetting } from "#/features/common/ToggleSetting.tsx";
import { keepRoundOnReseedAtom } from "#/features/store/seed.ts";

export const KeepMarksOnSeedChangeToggle = () => {
  const [keepMarks, setKeepMarks] = useAtom(keepRoundOnReseedAtom);

  return (
    <ToggleSetting
      label="シード変更時にリセットしない"
      checked={keepMarks}
      onChange={setKeepMarks}
    />
  );
};
