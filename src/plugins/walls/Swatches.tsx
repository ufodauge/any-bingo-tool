import type { ReactNode } from "react";

import { Eraser } from "lucide-react";

type Props = {
  /** 0 = 消しゴム、1.. = パレットの添字 + 1 */
  value: number;
  palette: readonly string[];
  onChange: (value: number) => void;
};

const base = "grid size-6 shrink-0 cursor-pointer place-items-center rounded-md";
const selectedClass = (selected: boolean) => (selected ? "ring-primary ring-2 ring-offset-1" : "");

/** 壁の色の選択。塗り (塗りつぶしの丸)・縁どり (輪) と見分けるため、壁の線そのままの太い棒にする */
export const WallSwatches = ({ value, palette, onChange }: Props): ReactNode => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="tooltip" data-tip="消しゴム">
      <button
        type="button"
        aria-label="消しゴム"
        className={`${base} text-base-content/70 ${selectedClass(value === 0)}`}
        onClick={() => onChange(0)}
      >
        <span className="size-5 fill-current">
          <Eraser className="size-full" />
        </span>
      </button>
    </span>
    {palette.map((color, i) => (
      <button
        type="button"
        key={`color-${i}`}
        aria-label={`色 ${i + 1}`}
        className={`${base} ${selectedClass(value === i + 1)}`}
        onClick={() => onChange(i + 1)}
      >
        <span
          className="border-base-content/40 block h-2 w-5 rounded-full border"
          style={{ backgroundColor: color }}
        />
      </button>
    ))}
  </div>
);
