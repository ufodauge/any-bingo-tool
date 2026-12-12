import { useAtom } from "jotai";
import { Eye, EyeOff, RefreshCw } from "lucide-react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { TextInput } from "#/core/ui/TextInput.tsx";
import { useRerollSeed } from "#/features/store/reroll.ts";
import { useSeedValue, useSetSeed } from "#/features/store/seed.ts";
import { seedVisibleAtom } from "#/features/store/seedVisibility.ts";

import styles from "#/features/settings/SeedInput.module.css";

type Props = {
  boardIndex?: number;
  label?: string;
};

export const SeedInput = ({ boardIndex, label }: Props) => {
  const seed = useSeedValue(boardIndex ?? 0);
  const setSeed = useSetSeed();
  const reroll = useRerollSeed();
  const [seedVisible, setSeedVisible] = useAtom(seedVisibleAtom);

  return (
    <div className={styles.seed}>
      <TextInput
        type="number"
        className={styles.input}
        data-concealed={!seedVisible}
        placeholder="seed"
        value={seed}
        aria-label={label ? `${label}のボードのシード` : "シード"}
        onChange={(e) =>
          setSeed({ boardIndex: boardIndex ?? 0, seed: e.currentTarget.valueAsNumber })
        }
      />
      <IconButton
        Icon={seedVisible ? Eye : EyeOff}
        label={seedVisible ? "シードを隠す" : "シードを表示"}
        onClick={() => setSeedVisible(!seedVisible)}
      />
      <IconButton
        Icon={RefreshCw}
        label={label ? `${label}のボードのシードを変える` : "シードを変える"}
        onClick={() => reroll(boardIndex)}
      />
    </div>
  );
};
