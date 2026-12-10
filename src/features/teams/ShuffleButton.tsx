import { Shuffle } from "lucide-react";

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
      <span className="size-5 fill-current">
        <Shuffle className="size-full" />
      </span>
    </button>
  </div>
);
