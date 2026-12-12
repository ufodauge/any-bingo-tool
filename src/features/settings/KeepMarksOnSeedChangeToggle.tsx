import { useAtom } from "jotai";

import { Toggle } from "#/core/ui/Toggle.tsx";
import { keepRoundOnReseedAtom } from "#/features/store/seed.ts";

export const KeepMarksOnSeedChangeToggle = () => {
  const [keepMarks, setKeepMarks] = useAtom(keepRoundOnReseedAtom);

  return (
    <Toggle label="シード変更時にリセットしない" checked={keepMarks} onChange={setKeepMarks} />
  );
};
