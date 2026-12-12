import { Shuffle } from "lucide-react";

import { IconButton } from "#/core/ui/IconButton.tsx";
import { teamsMessages } from "#/messages/teams.ts";

type Props = {
  onClick: () => void;
};

export const ShuffleButton = ({ onClick }: Props) => (
  <IconButton Icon={Shuffle} label={teamsMessages.shuffle} onClick={onClick} />
);
