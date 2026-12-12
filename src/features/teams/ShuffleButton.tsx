import { Shuffle } from "lucide-react";
import { FilledIcon } from "#/features/common/FilledIcon.tsx";

type Props = {
  onClick: () => void;
};

export const ShuffleButton = ({ onClick }: Props) => (
  <div className="tooltip tooltip-bottom" data-tip="チーム分けをシャッフル">
    <button
      className="btn btn-sm btn-primary btn-square"
      onClick={onClick}
      aria-label="チーム分けをシャッフル"
    >
      <FilledIcon size={5} Icon={Shuffle} />
    </button>
  </div>
);
