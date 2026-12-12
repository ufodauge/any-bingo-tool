import { Shuffle } from "lucide-react";

import { IconButton } from "#/core/ui/IconButton.tsx";

type Props = {
  onClick: () => void;
};

export const ShuffleButton = ({ onClick }: Props) => (
  <IconButton Icon={Shuffle} label="チーム分けをシャッフル" onClick={onClick} />
);
