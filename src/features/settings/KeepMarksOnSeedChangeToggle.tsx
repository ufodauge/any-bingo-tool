import { useAtom } from "jotai";

import { ToggleSetting } from "../common/ToggleSetting";
import { keepRoundOnReseedAtom } from "../store/seed";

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
