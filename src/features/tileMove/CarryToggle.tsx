import type { IconName } from "@any-bingo/contract/icon.ts";
import { useAtomValue, useSetAtom } from "jotai";
import type { ReactNode } from "react";

import { IconToggle } from "#/core/ui/IconToggle.tsx";
import { iconOf } from "#/core/view/icons.ts";
import { keptTagsAtom, setCarriedAtom } from "#/features/store/carried.ts";

type Props = { tag: number; icon: IconName; label: string };

export const CarryToggle = ({ tag, icon, label }: Props): ReactNode => {
  const keptTags = useAtomValue(keptTagsAtom);
  const setCarried = useSetAtom(setCarriedAtom);
  return (
    <IconToggle
      Icon={iconOf(icon)}
      label={label}
      pressed={!keptTags.includes(tag)}
      onPressedChange={(carried) => setCarried({ tag, carried })}
    />
  );
};
